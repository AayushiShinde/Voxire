import {
  GlobalWorkerOptions,
  InvalidPDFException,
  PasswordException,
  RenderingCancelledException,
  getDocument,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
  type RenderTask,
} from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { TextItem, TextMarkedContent } from 'pdfjs-dist/types/src/display/api';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type {
  PdfExtractionProgress,
  PdfLoadErrorCode,
  PdfPageContent,
  PdfSentence,
  PdfValidationError,
  UploadedPdfDocument,
} from '../types';

const PDF_SIGNATURE = '%PDF-';
const HEADER_SCAN_BYTES = 1024;
const ACCEPTED_MIME_TYPES = new Set(['application/pdf', 'application/x-pdf']);

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 2.5;
export const ZOOM_STEP = 0.15;

let workerConfigured = false;

export function ensurePdfWorkerConfigured(): void {
  if (workerConfigured) {
    return;
  }

  if (!GlobalWorkerOptions.workerSrc) {
    GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  }

  workerConfigured = true;
}

export type PdfValidationResult =
  | { ok: true; document: UploadedPdfDocument }
  | { ok: false; error: PdfValidationError };

export class PdfProcessingError extends Error {
  readonly code: PdfLoadErrorCode;

  constructor(code: PdfLoadErrorCode, message: string) {
    super(message);
    this.name = 'PdfProcessingError';
    this.code = code;
  }
}

/**
 * Formats byte counts into human-readable file sizes.
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'] as const;
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exponent);
  return `${value >= 10 || exponent === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[exponent]}`;
}

async function readFileAsArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }

  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as ArrayBuffer.'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Unable to read file.'));
    reader.readAsArrayBuffer(blob);
  });
}

function hasPdfSignature(bytes: Uint8Array): boolean {
  const decoded = new TextDecoder('latin1').decode(bytes);
  return decoded.includes(PDF_SIGNATURE);
}

/**
 * Validates that a user-provided file is a non-empty, genuine PDF document.
 * Checks file size, extension/MIME type, and the `%PDF-` header signature.
 */
export async function validatePdfFile(file: File | null | undefined): Promise<PdfValidationResult> {
  if (!file) {
    return {
      ok: false,
      error: {
        code: 'NO_FILE',
        message: 'No file was provided. Please select a PDF document.',
      },
    };
  }

  if (file.size === 0) {
    return {
      ok: false,
      error: {
        code: 'EMPTY_FILE',
        message: `"${file.name}" is empty (0 bytes). Please choose a valid PDF document.`,
      },
    };
  }

  const hasPdfExtension = file.name.toLowerCase().endsWith('.pdf');
  const hasKnownMime = file.type ? ACCEPTED_MIME_TYPES.has(file.type.toLowerCase()) : false;

  if (!hasPdfExtension && !hasKnownMime) {
    return {
      ok: false,
      error: {
        code: 'INVALID_TYPE',
        message: `"${file.name}" is not a PDF file. Please upload a document with a .pdf extension.`,
      },
    };
  }

  if (file.type && !hasKnownMime) {
    return {
      ok: false,
      error: {
        code: 'INVALID_TYPE',
        message: `"${file.name}" has an unsupported file type (${file.type}). Only PDF files are supported.`,
      },
    };
  }

  try {
    const buffer = await readFileAsArrayBuffer(file.slice(0, HEADER_SCAN_BYTES));
    const headerBytes = new Uint8Array(buffer);
    if (!hasPdfSignature(headerBytes)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_SIGNATURE',
          message: `"${file.name}" does not contain a valid PDF header (%PDF-). The file may be corrupted or renamed.`,
        },
      };
    }
  } catch {
    return {
      ok: false,
      error: {
        code: 'READ_ERROR',
        message: `Could not read "${file.name}" from your device. Please check file permissions and try again.`,
      },
    };
  }

  const document: UploadedPdfDocument = {
    id: `${file.name}-${file.size}-${file.lastModified}-${Date.now()}`,
    file,
    name: file.name,
    sizeBytes: file.size,
    formattedSize: formatFileSize(file.size),
    lastModified: file.lastModified,
    mimeType: file.type || 'application/pdf',
    uploadedAt: Date.now(),
  };

  return { ok: true, document };
}

export function clampZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) {
    return 1;
  }
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(zoom.toFixed(2))));
}

export function computeFitToWidthScale(
  pageWidthAtScaleOne: number,
  containerWidth: number,
  horizontalPaddingPx = 32,
): number {
  if (
    !Number.isFinite(pageWidthAtScaleOne) ||
    pageWidthAtScaleOne <= 0 ||
    !Number.isFinite(containerWidth) ||
    containerWidth <= horizontalPaddingPx
  ) {
    return 1;
  }
  const availableWidth = containerWidth - horizontalPaddingPx;
  return clampZoom(availableWidth / pageWidthAtScaleOne);
}

/**
 * Loads a PDF file once into a PDF.js PDFDocumentProxy.
 * Maps encrypted, corrupted, and zero-page PDFs into clear PdfProcessingError instances.
 */
export async function loadPdfDocument(
  file: File,
  signal?: AbortSignal,
): Promise<PDFDocumentProxy> {
  ensurePdfWorkerConfigured();

  if (file.size === 0) {
    throw new PdfProcessingError(
      'EMPTY_PDF',
      `"${file.name}" is empty (0 bytes) and cannot be opened.`,
    );
  }

  let loadingTask: PDFDocumentLoadingTask | null = null;

  const handleAbort = () => {
    if (loadingTask) {
      void loadingTask.destroy();
    }
  };

  if (signal?.aborted) {
    throw new DOMException('PDF loading was aborted.', 'AbortError');
  }

  signal?.addEventListener('abort', handleAbort, { once: true });

  try {
    const buffer = await readFileAsArrayBuffer(file);
    if (signal?.aborted) {
      throw new DOMException('PDF loading was aborted.', 'AbortError');
    }

    loadingTask = getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
    });

    const pdfDoc = await loadingTask.promise;

    if (signal?.aborted) {
      await destroyPdfDocument(pdfDoc);
      throw new DOMException('PDF loading was aborted.', 'AbortError');
    }

    if (pdfDoc.numPages === 0) {
      await destroyPdfDocument(pdfDoc);
      throw new PdfProcessingError(
        'EMPTY_PDF',
        `"${file.name}" has 0 pages and contains no content to display.`,
      );
    }

    return pdfDoc;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    if (err instanceof PdfProcessingError) {
      throw err;
    }
    if (err instanceof PasswordException || (err instanceof Error && err.name === 'PasswordException')) {
      throw new PdfProcessingError(
        'ENCRYPTED_PDF',
        `"${file.name}" is password-protected or encrypted. Voxire cannot open encrypted PDFs yet.`,
      );
    }
    if (
      err instanceof InvalidPDFException ||
      (err instanceof Error &&
        (err.name === 'InvalidPDFException' ||
          err.name === 'MissingPDFException' ||
          err.name === 'FormatError'))
    ) {
      throw new PdfProcessingError(
        'CORRUPTED_PDF',
        `"${file.name}" appears corrupted or uses an unsupported PDF structure.`,
      );
    }

    const detail = err instanceof Error ? err.message : 'Unknown PDF loading error.';
    throw new PdfProcessingError(
      'CORRUPTED_PDF',
      `Failed to open "${file.name}": ${detail}`,
    );
  } finally {
    signal?.removeEventListener('abort', handleAbort);
  }
}

export async function destroyPdfDocument(
  pdfDoc: PDFDocumentProxy | null | undefined,
): Promise<void> {
  if (!pdfDoc) {
    return;
  }
  try {
    await pdfDoc.cleanup();
  } catch {
    // Cleanup errors during teardown should not crash the UI
  }
  try {
    await pdfDoc.loadingTask.destroy();
  } catch {
    // Teardown errors should not crash the UI
  }
}

export interface RenderPdfPageOptions {
  scale: number;
  devicePixelRatio?: number;
  signal?: AbortSignal;
}

export interface RenderedPageDimensions {
  width: number;
  height: number;
  pageWidthAtScaleOne: number;
}

/**
 * Renders a single PDF page onto a target HTMLCanvasElement with crisp HiDPI scaling.
 * Automatically cancels cleanly if aborted.
 */
export async function renderPdfPage(
  pdfDoc: PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  options: RenderPdfPageOptions,
): Promise<RenderedPageDimensions> {
  const { scale, devicePixelRatio = 1, signal } = options;
  let activeRenderTask: RenderTask | null = null;

  const handleAbort = () => {
    if (activeRenderTask) {
      activeRenderTask.cancel();
    }
  };

  if (signal?.aborted) {
    throw new DOMException('Page rendering aborted.', 'AbortError');
  }

  signal?.addEventListener('abort', handleAbort, { once: true });

  const page = await pdfDoc.getPage(pageNumber);
  try {
    if (signal?.aborted) {
      throw new DOMException('Page rendering aborted.', 'AbortError');
    }

    const baseViewport = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale });
    const outputScale = Math.min(Math.max(devicePixelRatio, 1), 2);

    const context = canvas.getContext('2d');
    if (!context) {
      throw new PdfProcessingError(
        'RENDER_ERROR',
        'Canvas 2D rendering context is unavailable in this browser.',
      );
    }

    canvas.width = Math.max(1, Math.floor(viewport.width * outputScale));
    canvas.height = Math.max(1, Math.floor(viewport.height * outputScale));
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    const transform =
      outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

    activeRenderTask = page.render({
      canvas,
      canvasContext: context,
      viewport,
      transform,
    });

    await activeRenderTask.promise;

    return {
      width: Math.floor(viewport.width),
      height: Math.floor(viewport.height),
      pageWidthAtScaleOne: baseViewport.width,
    };
  } catch (err) {
    if (
      err instanceof RenderingCancelledException ||
      (err instanceof Error &&
        (err.name === 'RenderingCancelledException' ||
          (err.name === 'AbortException' && signal?.aborted)))
    ) {
      throw new DOMException('Page rendering cancelled.', 'AbortError');
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    if (err instanceof PdfProcessingError) {
      throw err;
    }
    const detail = err instanceof Error ? err.message : 'Unable to render page.';
    throw new PdfProcessingError(
      'RENDER_ERROR',
      `Could not render page ${pageNumber}: ${detail}`,
    );
  } finally {
    signal?.removeEventListener('abort', handleAbort);
    page.cleanup();
  }
}

function isTextItem(item: TextItem | TextMarkedContent): item is TextItem {
  return 'str' in item && typeof item.str === 'string';
}

interface PositionedLine {
  text: string;
  y: number;
  height: number;
}

/**
 * Reconstructs natural reading order, word spacing, lines, and paragraphs
 * from PDF.js TextContent items without merging unrelated words.
 */
export function reconstructPageText(items: ReadonlyArray<TextItem | TextMarkedContent>): {
  rawText: string;
  paragraphs: string[];
  hasSelectableText: boolean;
} {
  const lines: PositionedLine[] = [];

  let currentLineParts: string[] = [];
  let currentLineY: number | null = null;
  let currentLineHeight = 12;
  let prevEndX: number | null = null;
  let prevEndedWithSpace = false;

  const flushLine = () => {
    const text = currentLineParts.join('').replace(/[ \t]+/g, ' ').trim();
    if (text.length > 0 && currentLineY !== null) {
      lines.push({ text, y: currentLineY, height: currentLineHeight });
    }
    currentLineParts = [];
    currentLineY = null;
    prevEndX = null;
    prevEndedWithSpace = false;
  };

  for (const rawItem of items) {
    if (!isTextItem(rawItem)) {
      continue;
    }

    const str = rawItem.str;
    const x = Array.isArray(rawItem.transform) ? Number(rawItem.transform[4] ?? 0) : 0;
    const y = Array.isArray(rawItem.transform) ? Number(rawItem.transform[5] ?? 0) : 0;
    const scaleX = Array.isArray(rawItem.transform) ? Number(rawItem.transform[0] ?? 0) : 0;
    const skewY = Array.isArray(rawItem.transform) ? Number(rawItem.transform[1] ?? 0) : 0;
    const fontSize = Math.hypot(scaleX, skewY) || rawItem.height || 12;
    const width = Number.isFinite(rawItem.width) ? rawItem.width : 0;

    if (currentLineY !== null) {
      const yDelta = Math.abs(y - currentLineY);
      const lineTolerance = Math.max(fontSize, currentLineHeight) * 0.45;
      if (yDelta > lineTolerance) {
        flushLine();
      }
    }

    if (str.length > 0) {
      if (currentLineY === null) {
        currentLineY = y;
        currentLineHeight = fontSize;
      } else {
        currentLineHeight = Math.max(currentLineHeight, fontSize);
      }

      const startsWithSpace = /^\s/.test(str);
      if (currentLineParts.length > 0 && prevEndX !== null && !prevEndedWithSpace && !startsWithSpace) {
        const horizontalGap = x - prevEndX;
        const spaceThreshold = fontSize * 0.16;
        if (horizontalGap > spaceThreshold || horizontalGap < -fontSize * 0.5) {
          currentLineParts.push(' ');
        }
      }

      currentLineParts.push(str);
      prevEndX = x + width;
      prevEndedWithSpace = /\s$/.test(str);
    }

    if (rawItem.hasEOL) {
      flushLine();
    }
  }

  flushLine();

  if (lines.length === 0) {
    return {
      rawText: '',
      paragraphs: [],
      hasSelectableText: false,
    };
  }

  const paragraphs: string[] = [];
  let activeParagraph = lines[0].text;

  for (let i = 1; i < lines.length; i += 1) {
    const prev = lines[i - 1];
    const curr = lines[i];
    const yGap = Math.abs(prev.y - curr.y);
    const refHeight = Math.max(prev.height, curr.height, 10);
    const isParagraphBreak = yGap > refHeight * 1.65;

    if (isParagraphBreak) {
      paragraphs.push(activeParagraph.trim());
      activeParagraph = curr.text;
    } else if (/[A-Za-z]-$/.test(activeParagraph) && /^[a-z]/.test(curr.text)) {
      activeParagraph = activeParagraph.slice(0, -1) + curr.text;
    } else {
      activeParagraph = `${activeParagraph} ${curr.text}`;
    }
  }

  if (activeParagraph.trim().length > 0) {
    paragraphs.push(activeParagraph.trim());
  }

  const normalizedParagraphs = paragraphs
    .map((p) => p.replace(/[ \t]+/g, ' ').trim())
    .filter((p) => p.length > 0);

  return {
    rawText: normalizedParagraphs.join('\n\n'),
    paragraphs: normalizedParagraphs,
    hasSelectableText: normalizedParagraphs.some((p) => p.length > 0),
  };
}

/**
 * Splits extracted paragraphs into ordered sentence chunks for reading and future TTS.
 */
export function splitParagraphsIntoSentences(
  paragraphs: readonly string[],
  pageNumber: number,
  startingGlobalIndex = 0,
): PdfSentence[] {
  const sentences: PdfSentence[] = [];
  let globalIndex = startingGlobalIndex;
  let indexInPage = 0;

  const hasIntlSegmenter =
    typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function';
  const segmenter = hasIntlSegmenter
    ? new Intl.Segmenter('en', { granularity: 'sentence' })
    : null;

  for (let paragraphIndex = 0; paragraphIndex < paragraphs.length; paragraphIndex += 1) {
    const trimmedParagraph = paragraphs[paragraphIndex].trim();
    if (!trimmedParagraph) {
      continue;
    }

    const rawSegments = segmenter
      ? Array.from(segmenter.segment(trimmedParagraph), (seg) => seg.segment)
      : trimmedParagraph.split(/(?<=[.!?])\s+/);

    for (const rawSegment of rawSegments) {
      const text = rawSegment.replace(/\s+/g, ' ').trim();
      if (!text) {
        continue;
      }
      sentences.push({
        id: `p${pageNumber}-s${indexInPage}`,
        pageNumber,
        paragraphIndex,
        indexInPage,
        globalIndex,
        text,
      });
      indexInPage += 1;
      globalIndex += 1;
    }
  }

  return sentences;
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

export interface ExtractAllPagesOptions {
  onProgress?: (progress: PdfExtractionProgress) => void;
  signal?: AbortSignal;
}

export interface PdfExtractionResult {
  pages: PdfPageContent[];
  totalSentences: number;
  needsOcr: boolean;
}

/**
 * Extracts text incrementally across every page of a loaded PDFDocumentProxy.
 * Never silently skips pages; reports when all pages lack selectable text (OCR required).
 */
export async function extractAllPagesText(
  pdfDoc: PDFDocumentProxy,
  options: ExtractAllPagesOptions = {},
): Promise<PdfExtractionResult> {
  const { onProgress, signal } = options;
  const totalPages = pdfDoc.numPages;
  const pages: PdfPageContent[] = [];
  let runningSentenceIndex = 0;

  for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
    if (signal?.aborted) {
      throw new DOMException('Text extraction aborted.', 'AbortError');
    }

    onProgress?.({
      currentPage: pageNumber,
      totalPages,
      status: 'extracting',
    });

    const page = await pdfDoc.getPage(pageNumber);
    try {
      const textContent = await page.getTextContent();
      const { rawText, paragraphs, hasSelectableText } = reconstructPageText(textContent.items);
      const sentences = splitParagraphsIntoSentences(
        paragraphs,
        pageNumber,
        runningSentenceIndex,
      );
      runningSentenceIndex += sentences.length;

      pages.push({
        pageNumber,
        rawText,
        paragraphs,
        sentences,
        hasSelectableText,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      const detail = err instanceof Error ? err.message : 'Text extraction failed.';
      throw new PdfProcessingError(
        'EXTRACTION_ERROR',
        `Failed to extract text from page ${pageNumber}: ${detail}`,
      );
    } finally {
      page.cleanup();
    }

    if (pageNumber < totalPages) {
      await yieldToMainThread();
    }
  }

  const hasAnyText = pages.some((page) => page.hasSelectableText);

  onProgress?.({
    currentPage: totalPages,
    totalPages,
    status: 'complete',
  });

  return {
    pages,
    totalSentences: runningSentenceIndex,
    needsOcr: !hasAnyText,
  };
}
