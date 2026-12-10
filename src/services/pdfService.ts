import type { PdfValidationError, UploadedPdfDocument } from '../types';

const PDF_SIGNATURE = '%PDF-';
const HEADER_SCAN_BYTES = 1024;
const ACCEPTED_MIME_TYPES = new Set(['application/pdf', 'application/x-pdf']);

export type PdfValidationResult =
  | { ok: true; document: UploadedPdfDocument }
  | { ok: false; error: PdfValidationError };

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

async function readHeaderSlice(file: File): Promise<Uint8Array> {
  const slice = file.slice(0, HEADER_SCAN_BYTES);

  if (typeof slice.arrayBuffer === 'function') {
    const buffer = await slice.arrayBuffer();
    return new Uint8Array(buffer);
  }

  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));
      } else {
        reject(new Error('Failed to read file header as ArrayBuffer.'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Unable to read file header.'));
    reader.readAsArrayBuffer(slice);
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
    const headerBytes = await readHeaderSlice(file);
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

