import { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  ZOOM_STEP,
  clampZoom,
  destroyPdfDocument,
  extractAllPagesText,
  loadPdfDocument,
} from '../services/pdfService';
import type {
  PdfExtractionProgress,
  PdfPageContent,
  PdfZoomMode,
  UploadedPdfDocument,
} from '../types';

const INITIAL_PROGRESS: PdfExtractionProgress = {
  currentPage: 0,
  totalPages: 0,
  status: 'idle',
};

export interface UsePdfDocumentResult {
  pdfDocument: PDFDocumentProxy | null;
  totalPages: number;
  currentPage: number;
  zoom: number;
  zoomMode: PdfZoomMode;
  isLoadingDocument: boolean;
  extractionProgress: PdfExtractionProgress;
  pages: PdfPageContent[];
  totalSentences: number;
  needsOcr: boolean;
  error: string | null;
  setCurrentPage: (page: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  setCustomZoom: (nextZoom: number) => void;
  enableFitToWidth: () => void;
  syncFitZoom: (computedScale: number) => void;
}

export function usePdfDocument(
  uploadedDoc: UploadedPdfDocument | null,
): UsePdfDocumentResult {
  const [pdfDocument, setPdfDocument] = useState<PDFDocumentProxy | null>(null);
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPageState] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [zoomMode, setZoomMode] = useState<PdfZoomMode>('custom');
  const [isLoadingDocument, setIsLoadingDocument] = useState(false);
  const [extractionProgress, setExtractionProgress] =
    useState<PdfExtractionProgress>(INITIAL_PROGRESS);
  const [pages, setPages] = useState<PdfPageContent[]>([]);
  const [totalSentences, setTotalSentences] = useState(0);
  const [needsOcr, setNeedsOcr] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeProxyRef = useRef<PDFDocumentProxy | null>(null);

  useEffect(() => {
    const abortController = new AbortController();
    let cancelled = false;

    async function teardownActiveProxy() {
      const proxy = activeProxyRef.current;
      activeProxyRef.current = null;
      setPdfDocument(null);
      await destroyPdfDocument(proxy);
    }

    if (!uploadedDoc) {
      void teardownActiveProxy();
      setTotalPages(0);
      setCurrentPageState(0);
      setZoom(1);
      setZoomMode('custom');
      setIsLoadingDocument(false);
      setExtractionProgress(INITIAL_PROGRESS);
      setPages([]);
      setTotalSentences(0);
      setNeedsOcr(false);
      setError(null);
      return () => {
        abortController.abort();
      };
    }

    async function openAndExtract() {
      await teardownActiveProxy();
      if (cancelled || !uploadedDoc) {
        return;
      }

      setIsLoadingDocument(true);
      setError(null);
      setNeedsOcr(false);
      setPages([]);
      setTotalSentences(0);
      setTotalPages(0);
      setCurrentPageState(0);
      setZoom(1);
      setZoomMode('custom');
      setExtractionProgress({ currentPage: 0, totalPages: 0, status: 'loading' });

      try {
        const proxy = await loadPdfDocument(uploadedDoc.file, abortController.signal);
        if (cancelled) {
          await destroyPdfDocument(proxy);
          return;
        }

        activeProxyRef.current = proxy;
        setPdfDocument(proxy);
        setTotalPages(proxy.numPages);
        setCurrentPageState(1);
        setIsLoadingDocument(false);

        const extraction = await extractAllPagesText(proxy, {
          signal: abortController.signal,
          onProgress: (progress) => {
            if (!cancelled) {
              setExtractionProgress(progress);
            }
          },
        });

        if (cancelled) {
          return;
        }

        setPages(extraction.pages);
        setTotalSentences(extraction.totalSentences);
        setNeedsOcr(extraction.needsOcr);
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'An unexpected error occurred while processing the PDF.';
        setError(message);
        setIsLoadingDocument(false);
        setExtractionProgress((prev) => ({ ...prev, status: 'error' }));
      }
    }

    void openAndExtract();

    return () => {
      cancelled = true;
      abortController.abort();
      const proxy = activeProxyRef.current;
      activeProxyRef.current = null;
      void destroyPdfDocument(proxy);
    };
  }, [uploadedDoc]);

  const setCurrentPage = useCallback(
    (nextPage: number) => {
      if (totalPages <= 0) {
        return;
      }
      const bounded = Math.max(1, Math.min(totalPages, nextPage));
      setCurrentPageState(bounded);
    },
    [totalPages],
  );

  const zoomIn = useCallback(() => {
    setZoomMode('custom');
    setZoom((prev) => clampZoom(prev + ZOOM_STEP));
  }, []);

  const zoomOut = useCallback(() => {
    setZoomMode('custom');
    setZoom((prev) => clampZoom(prev - ZOOM_STEP));
  }, []);

  const setCustomZoom = useCallback((nextZoom: number) => {
    setZoomMode('custom');
    setZoom(clampZoom(nextZoom));
  }, []);

  const enableFitToWidth = useCallback(() => {
    setZoomMode('fit-width');
  }, []);

  const syncFitZoom = useCallback((computedScale: number) => {
    setZoom((prev) => {
      const clamped = clampZoom(computedScale);
      return Math.abs(prev - clamped) < 0.01 ? prev : clamped;
    });
  }, []);

  return {
    pdfDocument,
    totalPages,
    currentPage,
    zoom,
    zoomMode,
    isLoadingDocument,
    extractionProgress,
    pages,
    totalSentences,
    needsOcr,
    error,
    setCurrentPage,
    zoomIn,
    zoomOut,
    setCustomZoom,
    enableFitToWidth,
    syncFitZoom,
  };
}
