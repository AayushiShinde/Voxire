import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  RefreshCw,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PDFUploader } from './PDFUploader';
import type { UploadedPdfDocument } from '../types';

interface PDFViewerProps {
  document: UploadedPdfDocument | null;
  currentPage: number;
  totalPages: number;
  zoom: number;
  uploadError: string | null;
  onPdfValidated: (document: UploadedPdfDocument) => void;
  onUploadError: (message: string | null) => void;
  onClearDocument: () => void;
  onZoomChange: (nextZoom: number) => void;
  onPageChange: (nextPage: number) => void;
}

export function PDFViewer({
  document,
  currentPage,
  totalPages,
  zoom,
  uploadError,
  onPdfValidated,
  onUploadError,
  onClearDocument,
  onZoomChange,
  onPageChange,
}: PDFViewerProps) {
  const hasRenderedPages = totalPages > 0;
  const zoomPercent = Math.round(zoom * 100);
  const formattedModifiedDate = document
    ? new Date(document.lastModified).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;

  return (
    <section
      aria-label="PDF Document Viewer"
      className="flex h-full flex-col rounded-2xl border border-indigo-400/15 bg-gradient-to-b from-[#0e152f]/95 to-[#090e21]/95 shadow-2xl shadow-black/40"
    >
      {/* Viewer Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-indigo-400/15 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/15 text-violet-300">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm font-semibold text-slate-100 sm:text-base">
              {document ? document.name : 'Document Viewer'}
            </h2>
            <p className="text-xs text-slate-400">
              {document
                ? `${document.formattedSize} · Ready for Milestone 2 rendering`
                : 'Upload a local PDF document to inspect and listen'}
            </p>
          </div>
        </div>

        {/* Page Navigation & Zoom Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Page navigation"
            className="flex items-center rounded-xl border border-indigo-400/20 bg-[#080c1d]/80 p-1"
          >
            <button
              type="button"
              disabled={!hasRenderedPages || currentPage <= 1}
              onClick={() => onPageChange(Math.max(1, currentPage - 1))}
              aria-label="Previous page"
              title={hasRenderedPages ? 'Previous page' : 'Available once PDF pages render (Milestone 2)'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-violet-500/20 hover:text-white focus-visible:outline-2 focus-visible:outline-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span
              className="min-w-[4.5rem] px-2 text-center text-xs font-medium tabular-nums text-slate-300"
              aria-live="polite"
            >
              {hasRenderedPages ? `${currentPage} / ${totalPages}` : '— / —'}
            </span>
            <button
              type="button"
              disabled={!hasRenderedPages || currentPage >= totalPages}
              onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
              aria-label="Next page"
              title={hasRenderedPages ? 'Next page' : 'Available once PDF pages render (Milestone 2)'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-violet-500/20 hover:text-white focus-visible:outline-2 focus-visible:outline-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div
            role="group"
            aria-label="Zoom controls"
            className="flex items-center rounded-xl border border-indigo-400/20 bg-[#080c1d]/80 p-1"
          >
            <button
              type="button"
              disabled={!document || zoom <= 0.5}
              onClick={() => onZoomChange(Math.max(0.5, Number((zoom - 0.15).toFixed(2))))}
              aria-label="Zoom out"
              title="Zoom out"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-violet-500/20 hover:text-white focus-visible:outline-2 focus-visible:outline-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-[3.25rem] px-1.5 text-center text-xs font-medium tabular-nums text-slate-300">
              {zoomPercent}%
            </span>
            <button
              type="button"
              disabled={!document || zoom >= 2}
              onClick={() => onZoomChange(Math.min(2, Number((zoom + 0.15).toFixed(2))))}
              aria-label="Zoom in"
              title="Zoom in"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-violet-500/20 hover:text-white focus-visible:outline-2 focus-visible:outline-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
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
            {/* Uploaded Document Verification Card */}
            <div className="rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-emerald-950/30 via-[#0e1633] to-[#13112c] p-5 shadow-lg">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-emerald-300 uppercase">
                      PDF Validated
                    </span>
                    <h3 className="mt-2 break-all font-display text-lg font-bold text-slate-100">
                      {document.name}
                    </h3>
                    <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-300">
                      <div>
                        <dt className="inline text-slate-400">Size: </dt>
                        <dd className="inline font-medium text-slate-200">
                          {document.formattedSize}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline text-slate-400">Type: </dt>
                        <dd className="inline font-medium text-slate-200">{document.mimeType}</dd>
                      </div>
                      {formattedModifiedDate && (
                        <div>
                          <dt className="inline text-slate-400">Modified: </dt>
                          <dd className="inline font-medium text-slate-200">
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
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 focus-visible:outline-2 focus-visible:outline-violet-400"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Remove PDF
                </button>
              </div>
            </div>

            {/* Page Render Canvas Area (Milestone 2 target) */}
            <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-indigo-400/15 bg-[#070b1a]/80 p-6 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-400/25 bg-violet-500/15 text-violet-300">
                <RefreshCw className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="font-display text-base font-semibold text-slate-100">
                PDF Page Canvas &amp; Text Extraction (Milestone 2)
              </p>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-300">
                Your file passed local validation and is loaded in memory at{' '}
                <span className="font-medium text-violet-300">{zoomPercent}%</span> zoom. PDF.js
                page rendering and page-by-page text extraction will be wired here next.
              </p>
            </div>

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

