import { describe, expect, it } from 'vitest';
import { formatFileSize, validatePdfFile } from './pdfService';

function createTestFile(content: string | Uint8Array, name: string, type: string): File {
  const blobPart = typeof content === 'string' ? content : new Uint8Array(content);
  return new File([blobPart], name, { type, lastModified: 1730000000000 });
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
    const file = createTestFile('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF', 'sample.pdf', 'application/pdf');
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

