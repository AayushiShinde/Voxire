import { useId, useRef, useState } from 'react';
import { AlertCircle, FileUp, ShieldCheck, UploadCloud } from 'lucide-react';
import { validatePdfFile } from '../services/pdfService';
import type { UploadedPdfDocument } from '../types';

interface PDFUploaderProps {
  onPdfValidated: (document: UploadedPdfDocument) => void;
  error: string | null;
  onError: (message: string | null) => void;
  compact?: boolean;
}

export function PDFUploader({
  onPdfValidated,
  error,
  onError,
  compact = false,
}: PDFUploaderProps) {
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [multiFileNotice, setMultiFileNotice] = useState<string | null>(null);

  async function processFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) {
      return;
    }

    setMultiFileNotice(
      fileList.length > 1
        ? `Multiple files detected (${fileList.length}). Voxire opens one PDF at a time—validating "${fileList[0].name}".`
        : null,
    );

    setIsValidating(true);
    onError(null);

    try {
      const result = await validatePdfFile(fileList[0]);
      if (result.ok) {
        onPdfValidated(result.document);
      } else {
        onError(result.error.message);
      }
    } finally {
      setIsValidating(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    void processFiles(event.target.files);
  }

  function handleDragOver(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) {
      setIsDragging(true);
    }
  }

  function handleDragLeave(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
      return;
    }
    setIsDragging(false);
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    void processFiles(event.dataTransfer?.files ?? null);
  }

  function openFilePicker() {
    fileInputRef.current?.click();
  }

  function handleDropzoneKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openFilePicker();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a PDF file by clicking or dragging and dropping"
        aria-describedby={`${inputId}-hint`}
        onClick={openFilePicker}
        onKeyDown={handleDropzoneKeyDown}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={[
          'group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition-all duration-200',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#993A8B]',
          compact ? 'px-5 py-7' : 'min-h-[340px] px-6 py-12 sm:px-10',
          isDragging
            ? 'border-[#993A8B] bg-[#BF7587]/25 shadow-[0_18px_45px_-18px_rgba(153,58,139,0.4)]'
            : 'border-[#BF7587]/75 bg-gradient-to-br from-[#EAD5D0] via-[#EAD5D0]/85 to-[#BF7587]/25 hover:border-[#993A8B]/70 hover:bg-[#EAD5D0]',
        ].join(' ')}
      >
        <input
          id={inputId}
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileChange}
          className="sr-only"
          aria-label="Choose PDF file"
        />

        <div
          className={[
            'mb-5 flex items-center justify-center rounded-2xl border transition-transform duration-200 group-hover:scale-105',
            compact ? 'h-12 w-12' : 'h-16 w-16',
            isDragging
              ? 'border-[#993A8B] bg-[#993A8B] text-white'
              : 'border-[#BF7587]/60 bg-[#F8F1EA]/90 text-[#A2574F]',
          ].join(' ')}
        >
          {isDragging ? (
            <FileUp className={compact ? 'h-5 w-5' : 'h-7 w-7'} aria-hidden="true" />
          ) : (
            <UploadCloud className={compact ? 'h-5 w-5' : 'h-7 w-7'} aria-hidden="true" />
          )}
        </div>

        <h3
          className={[
            'font-display font-bold tracking-tight text-[#A2574F]',
            compact ? 'text-base sm:text-lg' : 'text-2xl sm:text-3xl',
          ].join(' ')}
        >
          {isValidating
            ? 'Validating your PDF...'
            : isDragging
              ? 'Drop your PDF here'
              : compact
                ? 'Switch to another PDF'
                : 'Bring your PDF to life.'}
        </h3>

        <p
          id={`${inputId}-hint`}
          className={[
            'mt-2 max-w-md leading-relaxed text-[#211C1D]',
            compact ? 'text-xs sm:text-sm' : 'text-sm sm:text-base',
          ].join(' ')}
        >
          {compact
            ? 'Drop a replacement .pdf file here or browse from your device.'
            : 'Drop your document here or browse your device.'}
        </p>

        <div className={compact ? 'mt-4' : 'mt-7'}>
          <button
            type="button"
            disabled={isValidating}
            onClick={(event) => {
              event.stopPropagation();
              openFilePicker();
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#993A8B] px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#993A8B]/20 transition hover:bg-[#7D2D71] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            {isValidating ? 'Checking file...' : compact ? 'Replace PDF File' : 'Choose PDF File'}
          </button>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-[#4E4240]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#993A8B]" aria-hidden="true" />
            100% client-side validation
          </span>
          <span>Verifies .pdf type, non-empty size &amp; %PDF- header</span>
        </div>
      </div>

      {multiFileNotice && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[#BF7587]/50 bg-[#EAD5D0]/70 px-4 py-2.5 text-xs font-medium text-[#211C1D]"
        >
          {multiFileNotice}
        </p>
      )}

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-3 rounded-xl border border-[#A2574F] bg-[#FFFBF7] px-4 py-3 text-sm text-[#211C1D] shadow-sm"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#A2574F]" aria-hidden="true" />
          <div>
            <p className="font-semibold text-[#A2574F]">Unable to load PDF</p>
            <p className="mt-0.5 text-[#211C1D]">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}
