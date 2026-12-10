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
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400',
          compact ? 'px-6 py-8' : 'min-h-[340px] px-6 py-12 sm:px-10',
          isDragging
            ? 'border-violet-400 bg-violet-500/15 shadow-[0_0_40px_-10px_rgba(139,92,246,0.55)]'
            : 'border-indigo-400/25 bg-[#0c1228]/70 hover:border-violet-400/60 hover:bg-[#111836]/85',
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
            'mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border transition-transform duration-200 group-hover:scale-105',
            isDragging
              ? 'border-violet-300/60 bg-violet-500/25 text-violet-200'
              : 'border-indigo-400/25 bg-gradient-to-br from-violet-600/25 to-indigo-600/20 text-violet-300',
          ].join(' ')}
        >
          {isDragging ? (
            <FileUp className="h-8 w-8" aria-hidden="true" />
          ) : (
            <UploadCloud className="h-8 w-8" aria-hidden="true" />
          )}
        </div>

        <h3 className="font-display text-lg font-semibold text-slate-100 sm:text-xl">
          {isValidating
            ? 'Validating PDF document...'
            : isDragging
              ? 'Drop your PDF here to load it'
              : 'Upload a PDF to start reading & listening'}
        </h3>

        <p id={`${inputId}-hint`} className="mt-2 max-w-md text-sm leading-relaxed text-slate-300">
          Drag and drop a local <span className="font-medium text-violet-300">.pdf</span> file here,
          or browse from your device. Files stay in your browser.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={isValidating}
            onClick={(event) => {
              event.stopPropagation();
              openFilePicker();
            }}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-950/50 transition hover:from-violet-500 hover:to-purple-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            {isValidating ? 'Checking file...' : 'Choose PDF File'}
          </button>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            100% client-side validation
          </span>
          <span>Checks .pdf type, non-empty size &amp; %PDF- signature</span>
        </div>
      </div>

      {multiFileNotice && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl border border-indigo-400/25 bg-indigo-950/50 px-4 py-2.5 text-xs text-indigo-200"
        >
          {multiFileNotice}
        </p>
      )}

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-950/45 px-4 py-3 text-sm text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
          <div>
            <p className="font-semibold text-rose-100">Unable to load PDF</p>
            <p className="mt-0.5 text-rose-200/90">{error}</p>
          </div>
        </div>
      )}
    </div>
  );
}

