import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  Maximize2,
  ScanText,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  MAX_ZOOM,
  MIN_ZOOM,
  computeFitToWidthScale,
  renderPdfPage,
} from '../services/pdfService';
import type {
  PdfExtractionProgress,
  PdfZoomMode,
  UploadedPdfDocument,
} from '../types';
import { PDFUploader } from './PDFUploader';

interface PDFViewerProps {
  document: UploadedPdfDocument | null;
  pdfDocument: PDFDocumentProxy | null;
  currentPage: number;
  totalPages: number;
  zoom: number;
  zoomMode: PdfZoomMode;
  isLoadingDocument: boolean;
  extractionProgress: PdfExtractionProgress;
  needsOcr: boolean;
  processingError: string | null;
  uploadError: string | null;
  onPdfValidated: (document: UploadedPdfDocument) => void;
  onUploadError: (message: string | null) => void;
  onClearDocument: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFitToWidth: () => void;
  onSyncFitZoom: (scale: number) => void;
  onPageChange: (nextPage: number) => void;
}

export function PDFViewer({
  document,
  pdfDocument,
  currentPage,
  totalPages,
  zoom,
  zoomMode,
  isLoadingDocument,
  extractionProgress,
  needsOcr,
  processingError,
  uploadError,
  onPdfValidated,
  onUploadError,
  onClearDocument,
  onZoomIn,
  onZoomOut,
  onFitToWidth,
  onSyncFitZoom,
  onPageChange,
}: PDFViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [isRenderingPage, setIsRenderingPage] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);

  const hasRenderedPages = totalPages > 0 && !processingError;
  const zoomPercent = Math.round(zoom * 100);
  const formattedModifiedDate = document
    ? new Date(document.lastModified).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  // Track canvas container width for responsive resizing & Fit-to-Width
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) {
      return;
    }

    const updateWidth = () => {
      const nextWidth = stage.clientWidth;
      if (nextWidth > 0) {
        setContainerWidth((prev) => (Math.abs(prev - nextWidth) > 2 ? nextWidth : prev));
      }
    };

    updateWidth();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }

    const observer = new ResizeObserver(() => {
      updateWidth();
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [document, pdfDocument]);

  const customZoomDep = zoomMode === 'custom' ? zoom : containerWidth;

  // Render the active page onto the canvas cleanly with cancellation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!pdfDocument || !canvas || currentPage < 1 || totalPages < 1 || processingError) {
      setIsRenderingPage(false);
      setRenderError(null);
      return;
    }

    const abortController = new AbortController();
    let cancelled = false;

    async function drawCurrentPage() {
      if (!pdfDocument || !canvas) {
        return;
      }

      setIsRenderingPage(true);
      setRenderError(null);

      try {
        let targetScale = zoom;
        if (zoomMode === 'fit-width') {
          const page = await pdfDocument.getPage(currentPage);
          const baseViewport = page.getViewport({ scale: 1 });
          page.cleanup();
          if (cancelled || abortController.signal.aborted) {
            return;
          }
          const stageWidth = stageRef.current?.clientWidth || containerWidth;
          targetScale = computeFitToWidthScale(baseViewport.width, stageWidth);
          onSyncFitZoom(targetScale);
        }

        await renderPdfPage(pdfDocument, currentPage, canvas, {
          scale: targetScale,
          devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
          signal: abortController.signal,
        });

        if (!cancelled) {
          setIsRenderingPage(false);
        }
      } catch (err) {
        if (cancelled || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        setIsRenderingPage(false);
        setRenderError(
          err instanceof Error ? err.message : 'Unable to render this PDF page.',
        );
      }
    }

    void drawCurrentPage();

    return () => {
      cancelled = true;
      abortController.abort();
    };
  }, [
    pdfDocument,
    currentPage,
    totalPages,
    zoomMode,
    customZoomDep,
    processingError,
    onSyncFitZoom,
  ]);

  const activeError = processingError || renderError;
  const isBusy = isLoadingDocument || isRenderingPage;

  return (
    <section
      aria-label="PDF Document Viewer"
      className="flex h-full flex-col rounded-3xl border border-[#BF7587]/35 bg-[#FFFBF7] shadow-[0_20px_50px_-24px_rgba(33,28,29,0.16)]"
    >
      {/* Viewer Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#BF7587]/25 px-4 py-4 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#BF7587]/40 bg-[#EAD5D0]/70 text-[#A2574F]">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm font-bold text-[#A2574F] sm:text-base">
              {document ? document.name : 'Document Viewer'}
            </h2>
            <p className="text-xs text-[#766A66]">
              {!document
                ? 'Upload a local PDF document to inspect and listen'
                : isLoadingDocument
                  ? `Opening PDF (${document.formattedSize})...`
                  : totalPages > 0
                    ? `${totalPages} ${totalPages === 1 ? 'page' : 'pages'} · ${document.formattedSize}`
                    : document.formattedSize}
            </p>
          </div>
        </div>

        {/* Page Navigation & Zoom Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Page navigation"
            className="flex items-center rounded-xl border border-[#BF7587]/35 bg-[#F8F1EA] p-1"
          >
            <button
              type="button"
              disabled={!hasRenderedPages || currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
              aria-label="Previous page"
              title="Previous page"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#211C1D] transition hover:bg-[#EAD5D0] focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span
              className="min-w-[4.5rem] px-2 text-center text-xs font-semibold tabular-nums text-[#211C1D]"
              aria-live="polite"
            >
              {hasRenderedPages ? `${currentPage} / ${totalPages}` : '— / —'}
            </span>
            <button
              type="button"
              disabled={!hasRenderedPages || currentPage >= totalPages}
              onClick={() => onPageChange(currentPage + 1)}
              aria-label="Next page"
              title="Next page"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#211C1D] transition hover:bg-[#EAD5D0] focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div
            role="group"
            aria-label="Zoom controls"
            className="flex items-center rounded-xl border border-[#BF7587]/35 bg-[#F8F1EA] p-1"
          >
            <button
              type="button"
              disabled={!hasRenderedPages || zoom <= MIN_ZOOM}
              onClick={onZoomOut}
              aria-label="Zoom out"
              title="Zoom out"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#211C1D] transition hover:bg-[#EAD5D0] focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-[3.25rem] px-1.5 text-center text-xs font-semibold tabular-nums text-[#211C1D]">
              {zoomPercent}%
            </span>
            <button
              type="button"
              disabled={!hasRenderedPages || zoom >= MAX_ZOOM}
              onClick={onZoomIn}
              aria-label="Zoom in"
              title="Zoom in"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#211C1D] transition hover:bg-[#EAD5D0] focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={!hasRenderedPages}
              aria-pressed={zoomMode === 'fit-width'}
              onClick={onFitToWidth}
              aria-label="Fit to width"
              title="Fit page to viewer width"
              className={[
                'ml-1 inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-40',
                zoomMode === 'fit-width'
                  ? 'bg-[#993A8B] text-white'
                  : 'text-[#211C1D] hover:bg-[#EAD5D0]',
              ].join(' ')}
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Fit</span>
            </button>
          </div>
        </div>
      </div>

      {/* Viewer Body */}
      <div className="voxire-scroll flex-1 overflow-y-auto p-4 sm:p-6">
        {!document ? (
          <PDFUploader
            onPdfValidated={onPdfValidated}
            error={uploadError}
            onError={onUploadError}
          />
        ) : (
          <div className="flex flex-col gap-5">
            {/* Uploaded Document Verification & Metadata Card */}
            <div className="rounded-2xl border border-[#BF7587]/55 bg-gradient-to-br from-[#EAD5D0]/85 via-[#EAD5D0]/65 to-[#F8F1EA] p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#993A8B]/15 text-[#993A8B]">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-[#993A8B] px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase">
                        PDF Validated
                      </span>
                      {extractionProgress.status === 'extracting' && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E68057]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#211C1D]">
                          <Loader2 className="h-3 w-3 animate-spin text-[#A2574F]" aria-hidden="true" />
                          Extracting page {extractionProgress.currentPage} of{' '}
                          {extractionProgress.totalPages}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 break-all font-display text-lg font-bold text-[#211C1D]">
                      {document.name}
                    </h3>
                    <dl className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#4E4240]">
                      <div>
                        <dt className="inline font-medium">Size: </dt>
                        <dd className="inline font-semibold text-[#211C1D]">
                          {document.formattedSize}
                        </dd>
                      </div>
                      {totalPages > 0 && (
                        <div>
                          <dt className="inline font-medium">Pages: </dt>
                          <dd className="inline font-semibold text-[#211C1D]">{totalPages}</dd>
                        </div>
                      )}
                      {formattedModifiedDate && (
                        <div>
                          <dt className="inline font-medium">Modified: </dt>
                          <dd className="inline font-semibold text-[#211C1D]">
                            {formattedModifiedDate}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClearDocument}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#A2574F]/45 bg-[#FFFBF7] px-4 py-2 text-xs font-semibold text-[#A2574F] transition hover:bg-[#A2574F] hover:text-white focus-visible:outline-2 focus-visible:outline-[#993A8B]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove PDF
                </button>
              </div>
            </div>

            {/* Scanned / OCR Notice */}
            {needsOcr && !activeError && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-start gap-3 rounded-2xl border border-[#E68057] bg-[#EAD5D0]/55 px-4 py-3.5 text-sm text-[#211C1D]"
              >
                <ScanText className="mt-0.5 h-5 w-5 shrink-0 text-[#A2574F]" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#A2574F]">
                    OCR Required — No Selectable Text Found
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#211C1D] sm:text-sm">
                    This PDF appears to contain scanned page images rather than embedded text. You
                    can inspect the pages below, but Optical Character Recognition (OCR) is needed
                    before text can be extracted or read aloud.
                  </p>
                </div>
              </div>
            )}

            {/* PDF Page Canvas Stage or Error Card */}
            {activeError ? (
              <div
                role="alert"
                aria-live="assertive"
                className="flex items-start gap-3 rounded-2xl border border-[#A2574F] bg-[#F8F1EA] p-5 text-sm text-[#211C1D]"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#A2574F]" aria-hidden="true" />
                <div>
                  <p className="font-display text-base font-bold text-[#A2574F]">
                    Could not open PDF document
                  </p>
                  <p className="mt-1 leading-relaxed text-[#211C1D]">{activeError}</p>
                </div>
              </div>
            ) : (
              <div
                ref={stageRef}
                className="voxire-scroll relative flex min-h-[420px] w-full items-start justify-center overflow-auto rounded-2xl border border-[#BF7587]/35 bg-[#F8F1EA] p-4"
              >
                {isBusy && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#F8F1EA]/85 backdrop-blur-[1px]"
                  >
                    <Loader2 className="h-7 w-7 animate-spin text-[#993A8B]" aria-hidden="true" />
                    <p className="text-xs font-semibold text-[#A2574F]">
                      {isLoadingDocument
                        ? 'Loading PDF document...'
                        : `Rendering page ${currentPage} of ${totalPages}...`}
                    </p>
                  </div>
                )}

                <canvas
                  ref={canvasRef}
                  aria-label={
                    totalPages > 0
                      ? `Rendered PDF page ${currentPage} of ${totalPages}`
                      : 'PDF page canvas'
                  }
                  className="rounded-lg bg-white shadow-[0_12px_35px_-15px_rgba(33,28,29,0.28)]"
                />
              </div>
            )}

            {/* Quick Replace Dropzone */}
            <PDFUploader
              compact
              onPdfValidated={onPdfValidated}
              error={uploadError}
              onError={onUploadError}
            />
          </div>
        )}
      </div>
    </section>
  );
}
