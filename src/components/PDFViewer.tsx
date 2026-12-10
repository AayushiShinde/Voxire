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
            className="flex items-center rounded-xl border border-[#BF7587]/35 bg-[#F8F1EA] p-1"
          >
            <button
              type="button"
              disabled={!hasRenderedPages || currentPage <= 1}
              onClick={() => onPageChange(Math.max(1, currentPage - 1))}
              aria-label="Previous page"
              title={
                hasRenderedPages
                  ? 'Previous page'
                  : 'Available once PDF pages render (Milestone 2)'
              }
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
              onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
              aria-label="Next page"
              title={
                hasRenderedPages ? 'Next page' : 'Available once PDF pages render (Milestone 2)'
              }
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
              disabled={!document || zoom <= 0.5}
              onClick={() => onZoomChange(Math.max(0.5, Number((zoom - 0.15).toFixed(2))))}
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
              disabled={!document || zoom >= 2}
              onClick={() => onZoomChange(Math.min(2, Number((zoom + 0.15).toFixed(2))))}
              aria-label="Zoom in"
              title="Zoom in"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#211C1D] transition hover:bg-[#EAD5D0] focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-40"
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
            <div className="rounded-2xl border border-[#BF7587]/55 bg-gradient-to-br from-[#EAD5D0]/85 via-[#EAD5D0]/65 to-[#F8F1EA] p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#993A8B]/15 text-[#993A8B]">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="inline-flex items-center rounded-full bg-[#993A8B] px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-white uppercase">
                      PDF Validated
                    </span>
                    <h3 className="mt-2 break-all font-display text-lg font-bold text-[#211C1D]">
                      {document.name}
                    </h3>
                    <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#4E4240]">
                      <div>
                        <dt className="inline font-medium">Size: </dt>
                        <dd className="inline font-semibold text-[#211C1D]">
                          {document.formattedSize}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-medium">Type: </dt>
                        <dd className="inline font-semibold text-[#211C1D]">{document.mimeType}</dd>
                      </div>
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

            {/* Page Render Canvas Area (Milestone 2 target) */}
            <div className="flex min-h-[250px] flex-col items-center justify-center rounded-2xl border border-[#BF7587]/35 bg-[#F8F1EA] p-6 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#BF7587]/40 bg-[#EAD5D0]/70 text-[#A2574F]">
                <RefreshCw className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="font-display text-base font-bold text-[#A2574F]">
                PDF Page Canvas &amp; Text Extraction (Milestone 2)
              </p>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#766A66]">
                Your file passed local validation and is staged at{' '}
                <span className="font-semibold text-[#993A8B]">{zoomPercent}%</span> zoom. PDF.js
                page rendering and page-by-page text extraction will connect here next.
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
