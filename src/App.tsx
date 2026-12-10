import { useState } from 'react';
import { AudioLines } from 'lucide-react';
import { AudioPlayer } from './components/AudioPlayer';
import { PDFViewer } from './components/PDFViewer';
import { useSpeech } from './hooks/useSpeech';
import type { UploadedPdfDocument } from './types';

export function App() {
  const [uploadedDoc, setUploadedDoc] = useState<UploadedPdfDocument | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [zoom, setZoom] = useState(1);

  const { state: speechState, setSpeed, setSelectedVoiceId } = useSpeech(0);

  function handlePdfValidated(document: UploadedPdfDocument) {
    setUploadedDoc(document);
    setUploadError(null);
    setCurrentPage(0);
    setTotalPages(0);
    setZoom(1);
  }

  function handleClearDocument() {
    setUploadedDoc(null);
    setUploadError(null);
    setCurrentPage(0);
    setTotalPages(0);
    setZoom(1);
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#070a17] text-slate-100">
      {/* Subtle Ambient Background Gradients */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_15%_15%,rgba(124,58,237,0.18),transparent_42%),radial-gradient(circle_at_85%_10%,rgba(79,70,229,0.16),transparent_40%),radial-gradient(circle_at_50%_95%,rgba(147,51,234,0.12),transparent_45%)]"
      />

      <a
        href="#voxire-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-violet-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-violet-200"
      >
        Skip to main content
      </a>

      {/* Top Navigation Bar */}
      <header className="border-b border-indigo-400/15 bg-[#080c1c]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-600 text-white shadow-lg shadow-violet-950/60">
              <AudioLines className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-display text-lg font-extrabold tracking-tight text-white sm:text-xl">
                  VOXIRE
                </h1>
                <span className="rounded-full border border-violet-400/30 bg-violet-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-violet-200">
                  Phase 1 · Milestone 1
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Accessible PDF Reader &amp; Read-Aloud Companion
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300">
            <span
              className={[
                'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-medium',
                uploadedDoc
                  ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200'
                  : 'border-indigo-400/20 bg-indigo-950/40 text-slate-300',
              ].join(' ')}
            >
              <span
                className={[
                  'h-2 w-2 rounded-full',
                  uploadedDoc ? 'bg-emerald-400' : 'bg-slate-400',
                ].join(' ')}
                aria-hidden="true"
              />
              {uploadedDoc ? `Loaded: ${uploadedDoc.name}` : 'No PDF loaded'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main
        id="voxire-main"
        className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7">
            <PDFViewer
              document={uploadedDoc}
              currentPage={currentPage}
              totalPages={totalPages}
              zoom={zoom}
              uploadError={uploadError}
              onPdfValidated={handlePdfValidated}
              onUploadError={setUploadError}
              onClearDocument={handleClearDocument}
              onZoomChange={setZoom}
              onPageChange={setCurrentPage}
            />
          </div>

          <div className="lg:col-span-5">
            <AudioPlayer
              document={uploadedDoc}
              currentPage={currentPage}
              totalPages={totalPages}
              speechState={speechState}
              onSpeedChange={setSpeed}
              onVoiceChange={setSelectedVoiceId}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;

