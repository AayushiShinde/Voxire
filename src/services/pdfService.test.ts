import { describe, expect, it, vi } from 'vitest';
import type { PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { TextItem } from 'pdfjs-dist/types/src/display/api';
import {
  PdfProcessingError,
  clampZoom,
  computeFitToWidthScale,
  destroyPdfDocument,
  extractAllPagesText,
  formatFileSize,
  loadPdfDocument,
  reconstructPageText,
  renderPdfPage,
  splitParagraphsIntoSentences,
  validatePdfFile,
} from './pdfService';
import { createEncryptedTestPdfFile, createRealPdfFile } from '../test/pdfFixtures';

function createTestFile(content: string | Uint8Array, name: string, type: string): File {
  const blobPart = typeof content === 'string' ? content : new Uint8Array(content);
  return new File([blobPart], name, { type, lastModified: 1730000000000 });
}

function makeTextItem(
  str: string,
  x: number,
  y: number,
  width = str.length * 6,
  height = 12,
  hasEOL = false,
): TextItem {
  return {
    str,
    dir: 'ltr',
    transform: [height, 0, 0, height, x, y],
    width,
    height,
    fontName: 'F1',
    hasEOL,
  };
}

describe('formatFileSize', () => {
  it('formats bytes, KB, and MB cleanly', () => {
    expect(formatFileSize(0)).toBe('0 B');
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1536)).toBe('1.5 KB');
    expect(formatFileSize(2 * 1024 * 1024)).toBe('2.0 MB');
  });
});

describe('validatePdfFile', () => {
  it('rejects missing file', async () => {
    const result = await validatePdfFile(null);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('NO_FILE');
    }
  });

  it('rejects empty 0-byte files', async () => {
    const file = createTestFile('', 'empty.pdf', 'application/pdf');
    const result = await validatePdfFile(file);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('EMPTY_FILE');
      expect(result.error.message).toContain('empty (0 bytes)');
    }
  });

  it('rejects non-PDF file extensions and MIME types', async () => {
    const file = createTestFile('hello world', 'notes.txt', 'text/plain');
    const result = await validatePdfFile(file);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('INVALID_TYPE');
    }
  });

  it('rejects .pdf files without a valid %PDF- header signature', async () => {
    const file = createTestFile('NOT A REAL PDF', 'fake.pdf', 'application/pdf');
    const result = await validatePdfFile(file);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('INVALID_SIGNATURE');
      expect(result.error.message).toContain('%PDF-');
    }
  });

  it('accepts a valid PDF file with %PDF- signature and application/pdf MIME', async () => {
    const file = createTestFile(
      '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF',
      'sample.pdf',
      'application/pdf',
    );
    const result = await validatePdfFile(file);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.document.name).toBe('sample.pdf');
      expect(result.document.sizeBytes).toBeGreaterThan(0);
      expect(result.document.mimeType).toBe('application/pdf');
    }
  });

  it('accepts a valid .pdf file when browser omits MIME type', async () => {
    const file = createTestFile('%PDF-1.4\n%test', 'os-no-mime.pdf', '');
    const result = await validatePdfFile(file);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.document.mimeType).toBe('application/pdf');
    }
  });
});

describe('zoom & fit-to-width calculations', () => {
  it('clamps zoom within supported bounds and computes fit-to-width scale', () => {
    expect(clampZoom(0.1)).toBe(0.5);
    expect(clampZoom(4)).toBe(2.5);
    expect(clampZoom(1.15)).toBe(1.15);
    expect(computeFitToWidthScale(612, 644, 32)).toBe(1);
    expect(computeFitToWidthScale(612, 950, 32)).toBe(1.5);
  });
});

describe('reconstructPageText & splitParagraphsIntoSentences', () => {
  it('preserves word spacing, wrapped lines, and paragraph breaks without merging words', () => {
    const items = [
      makeTextItem('Desert', 72, 720, 36, 12),
      makeTextItem('Dusk', 114, 720, 28, 12, true),
      makeTextItem('Reading', 72, 705, 42, 12),
      makeTextItem('experiences.', 120, 705, 65, 12, true),
      // Larger Y gap -> new paragraph
      makeTextItem('Second', 72, 675, 40, 12),
      makeTextItem('paragraph.', 118, 675, 55, 12, true),
    ];

    const result = reconstructPageText(items);
    expect(result.hasSelectableText).toBe(true);
    expect(result.paragraphs).toEqual([
      'Desert Dusk Reading experiences.',
      'Second paragraph.',
    ]);

    const sentences = splitParagraphsIntoSentences(result.paragraphs, 1, 0);
    expect(sentences.map((s) => s.text)).toEqual([
      'Desert Dusk Reading experiences.',
      'Second paragraph.',
    ]);
    expect(sentences[1].globalIndex).toBe(1);
  });

  it('joins soft-hyphenated words across line wraps without inserting spaces', () => {
    const items = [
      makeTextItem('accessi-', 72, 720, 44, 12, true),
      makeTextItem('bility matters.', 72, 706, 70, 12, true),
    ];

    const result = reconstructPageText(items);
    expect(result.paragraphs).toEqual(['accessibility matters.']);
  });
});

describe('Real PDF.js loading & text extraction', () => {
  it('loads a real multi-page PDF and extracts ordered page-by-page text', async () => {
    const pdfFile = createRealPdfFile(
      [
        {
          lines: [
            { text: 'Welcome to Voxire.', x: 72, y: 720, fontSize: 14 },
            { text: 'Turn pages into experiences.', x: 72, y: 690, fontSize: 12 },
          ],
        },
        {
          lines: [
            { text: 'Chapter Two begins here.', x: 72, y: 720, fontSize: 12 },
            { text: 'Paragraphs stay intact.', x: 72, y: 685, fontSize: 12 },
          ],
        },
      ],
      'multi-page.pdf',
    );

    const pdfDoc = await loadPdfDocument(pdfFile);
    try {
      expect(pdfDoc.numPages).toBe(2);

      const progressUpdates: number[] = [];
      const extraction = await extractAllPagesText(pdfDoc, {
        onProgress: (progress) => {
          if (progress.status === 'extracting') {
            progressUpdates.push(progress.currentPage);
          }
        },
      });

      expect(progressUpdates).toEqual([1, 2]);
      expect(extraction.needsOcr).toBe(false);
      expect(extraction.pages).toHaveLength(2);
      expect(extraction.pages[0].rawText).toContain('Welcome to Voxire.');
      expect(extraction.pages[0].rawText).toContain('Turn pages into experiences.');
      expect(extraction.pages[1].rawText).toContain('Chapter Two begins here.');
      expect(extraction.pages[1].rawText).toContain('Paragraphs stay intact.');
      expect(extraction.totalSentences).toBeGreaterThanOrEqual(4);
    } finally {
      await destroyPdfDocument(pdfDoc);
    }
  });

  it('detects a scanned/image-only PDF with no selectable text and flags OCR required', async () => {
    const scannedPdf = createRealPdfFile([{ lines: [] }, { lines: [] }], 'scanned-pages.pdf');

    const pdfDoc = await loadPdfDocument(scannedPdf);
    try {
      const extraction = await extractAllPagesText(pdfDoc);
      expect(extraction.pages).toHaveLength(2);
      expect(extraction.needsOcr).toBe(true);
      expect(extraction.totalSentences).toBe(0);
    } finally {
      await destroyPdfDocument(pdfDoc);
    }
  });

  it('rejects a 0-page empty PDF with EMPTY_PDF error', async () => {
    const emptyPagesPdf = createRealPdfFile([], 'zero-pages.pdf');

    await expect(loadPdfDocument(emptyPagesPdf)).rejects.toMatchObject({
      name: 'PdfProcessingError',
      code: 'EMPTY_PDF',
    });
  });

  it('rejects a corrupted PDF structure with CORRUPTED_PDF error', async () => {
    const corrupted = createTestFile('%PDF-1.7\n%%CORRUPT_BODY%%', 'broken.pdf', 'application/pdf');

    await expect(loadPdfDocument(corrupted)).rejects.toMatchObject({
      name: 'PdfProcessingError',
      code: 'CORRUPTED_PDF',
    });
  });

  it('rejects an encrypted PDF with ENCRYPTED_PDF error', async () => {
    const encrypted = createEncryptedTestPdfFile('secret.pdf');

    await expect(loadPdfDocument(encrypted)).rejects.toMatchObject({
      name: 'PdfProcessingError',
      code: 'ENCRYPTED_PDF',
    });
  });

  it('surfaces EXTRACTION_ERROR if getTextContent fails on a page', async () => {
    const fakeDoc = {
      numPages: 1,
      getPage: vi.fn().mockResolvedValue({
        getTextContent: vi.fn().mockRejectedValue(new Error('Stream decode error')),
        cleanup: vi.fn(),
      }),
    } as unknown as PDFDocumentProxy;

    await expect(extractAllPagesText(fakeDoc)).rejects.toMatchObject({
      name: 'PdfProcessingError',
      code: 'EXTRACTION_ERROR',
    });
  });
});

describe('renderPdfPage', () => {
  it('renders a page onto a canvas with HiDPI dimensions and cleans up page', async () => {
    const canvas = document.createElement('canvas');
    const mockContext = {} as CanvasRenderingContext2D;
    vi.spyOn(canvas, 'getContext').mockReturnValue(mockContext);

    const cleanup = vi.fn();
    const render = vi.fn().mockReturnValue({
      promise: Promise.resolve(),
      cancel: vi.fn(),
    });
    const fakeDoc = {
      numPages: 1,
      getPage: vi.fn().mockResolvedValue({
        getViewport: ({ scale }: { scale: number }) => ({
          width: 600 * scale,
          height: 800 * scale,
        }),
        render,
        cleanup,
      }),
    } as unknown as PDFDocumentProxy;

    const dims = await renderPdfPage(fakeDoc, 1, canvas, {
      scale: 1.5,
      devicePixelRatio: 2,
    });

    expect(dims).toEqual({ width: 900, height: 1200, pageWidthAtScaleOne: 600 });
    expect(canvas.width).toBe(1800);
    expect(canvas.height).toBe(2400);
    expect(canvas.style.width).toBe('900px');
    expect(render).toHaveBeenCalledTimes(1);
    expect(cleanup).toHaveBeenCalledTimes(1);
  });

  it('throws RENDER_ERROR when Canvas 2D context is unavailable', async () => {
    const canvas = document.createElement('canvas');
    vi.spyOn(canvas, 'getContext').mockReturnValue(null);

    const cleanup = vi.fn();
    const fakeDoc = {
      numPages: 1,
      getPage: vi.fn().mockResolvedValue({
        getViewport: ({ scale }: { scale: number }) => ({
          width: 600 * scale,
          height: 800 * scale,
        }),
        cleanup,
      }),
    } as unknown as PDFDocumentProxy;

    await expect(
      renderPdfPage(fakeDoc, 1, canvas, { scale: 1 }),
    ).rejects.toBeInstanceOf(PdfProcessingError);
    expect(cleanup).toHaveBeenCalledTimes(1);
  });
});
