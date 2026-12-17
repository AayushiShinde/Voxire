import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AudioLines } from 'lucide-react';
import { AudioPlayer } from './components/AudioPlayer';
import { HeroSection } from './components/HeroSection';
import { PDFViewer } from './components/PDFViewer';
import { usePdfDocument } from './hooks/usePdfDocument';
import { useScrollReveal } from './hooks/useScrollReveal';
import { useSpeech } from './hooks/useSpeech';
import type { UploadedPdfDocument } from './types';

export function App() {
  const [uploadedDoc, setUploadedDoc] = useState<UploadedPdfDocument | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const mainRef = useRef<HTMLElement | null>(null);
  const { ref: uploadSectionRef, isVisible: isUploadVisible } = useScrollReveal<HTMLDivElement>();

  const {
    pdfDocument,
    totalPages,
    currentPage,
    zoom,
    zoomMode,
    isLoadingDocument,
    extractionProgress,
    pages,
    needsOcr,
    error: processingError,
    setCurrentPage,
    zoomIn,
    zoomOut,
    enableFitToWidth,
    syncFitZoom,
  } = usePdfDocument(uploadedDoc);

  const allSentences = useMemo(() => pages.flatMap((page) => page.sentences), [pages]);

  const {
    state: speechState,
    togglePlayPause,
    stop,
    previousSentence,
    nextSentence,
    jumpToSentence,
    syncToPage,
    setSpeed,
    setSelectedVoiceId,
  } = useSpeech({
    sentences: allSentences,
    currentPage,
    onPageChange: setCurrentPage,
  });

  const handleManualPageChange = useCallback(
    (nextPage: number) => {
      setCurrentPage(nextPage);
      syncToPage(nextPage);
    },
    [setCurrentPage, syncToPage],
  );

  useEffect(() => {
    if (!uploadedDoc || typeof window === 'undefined') {
      return;
    }
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (typeof window.scrollTo === 'function') {
      window.scrollTo({
        top: 0,
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
    }
  }, [uploadedDoc]);

  function handlePdfValidated(document: UploadedPdfDocument) {
    stop();
    setUploadedDoc(document);
    setUploadError(null);
  }

  function handleClearDocument() {
    stop();
    setUploadedDoc(null);
    setUploadError(null);
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#F8F1EA] text-[#211C1D]">
      {/* Subtle Desert Dusk Ambient Washes */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_12%_12%,rgba(230,128,87,0.14),transparent_42%),radial-gradient(circle_at_88%_16%,rgba(191,117,135,0.16),transparent_42%),radial-gradient(circle_at_70%_88%,rgba(153,58,139,0.08),transparent_45%)]"
      />

      <a
        href="#voxire-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-[#993A8B] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-[#211C1D]"
      >
        Skip to main content
      </a>

      {/* Minimal Editorial Header */}
      <header className="sticky top-0 z-30 border-b border-[#BF7587]/25 bg-[#F8F1EA]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#993A8B] text-white shadow-sm shadow-[#993A8B]/25">
              <AudioLines className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              {uploadedDoc ? (
                <h1 className="font-display text-lg font-extrabold tracking-tight text-[#A2574F]">
                  VOXIRE
                </h1>
              ) : (
                <span className="block font-display text-lg font-extrabold tracking-tight text-[#A2574F]">
                  VOXIRE
                </span>
              )}
              <p className="text-xs text-[#766A66]">
                Turn pages into experiences · Accessible PDF Reader
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            {!uploadedDoc && (
              <a
                href="#voxire-upload"
                className="hidden font-semibold text-[#993A8B] underline-offset-4 transition hover:underline focus-visible:outline-2 focus-visible:outline-[#993A8B] sm:inline"
              >
                Upload PDF
              </a>
            )}
            <span
              className={[
                'inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-medium',
                uploadedDoc
                  ? 'border-[#993A8B]/35 bg-[#EAD5D0]/80 text-[#211C1D]'
                  : 'border-[#BF7587]/40 bg-[#FFFBF7] text-[#766A66]',
              ].join(' ')}
            >
              <span
                className={[
                  'h-2 w-2 rounded-full',
                  uploadedDoc ? 'bg-[#993A8B]' : 'bg-[#E68057]',
                ].join(' ')}
                aria-hidden="true"
              />
              {uploadedDoc ? `Loaded: ${uploadedDoc.name}` : 'No PDF loaded'}
            </span>
          </div>
        </div>
      </header>

      <main
        id="voxire-main"
        ref={mainRef}
        className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8"
      >
        {!uploadedDoc && <HeroSection />}

        {/* Scroll-Revealed Upload & Companion Workspace / Active Reader Interface */}
        <div
          id="voxire-upload"
          ref={uploadSectionRef}
          className={[
            uploadedDoc ? 'pt-6 sm:pt-8' : 'scroll-mt-20 pt-4 sm:pt-8',
            'transition-all duration-700 ease-out motion-reduce:transform-none motion-reduce:transition-none',
            uploadedDoc || isUploadVisible
              ? 'translate-y-0 opacity-100'
              : 'translate-y-6 opacity-0',
          ].join(' ')}
        >
          {!uploadedDoc && (
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-[#A2574F] uppercase">
                  Document Workspace
                </p>
                <p className="mt-1 text-sm text-[#766A66]">
                  Drop a PDF below to transition straight into the Voxire reader and audio player.
                </p>
              </div>
              <span className="h-px flex-1 bg-[#BF7587]/25 max-sm:hidden" aria-hidden="true" />
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7">
              <PDFViewer
                document={uploadedDoc}
                pdfDocument={pdfDocument}
                currentPage={currentPage}
                totalPages={totalPages}
                zoom={zoom}
                zoomMode={zoomMode}
                isLoadingDocument={isLoadingDocument}
                extractionProgress={extractionProgress}
                needsOcr={needsOcr}
                processingError={processingError}
                uploadError={uploadError}
                onPdfValidated={handlePdfValidated}
                onUploadError={setUploadError}
                onClearDocument={handleClearDocument}
                onZoomIn={zoomIn}
                onZoomOut={zoomOut}
                onFitToWidth={enableFitToWidth}
                onSyncFitZoom={syncFitZoom}
                onPageChange={handleManualPageChange}
              />
            </div>

            <div className="lg:col-span-5">
              <AudioPlayer
                document={uploadedDoc}
                currentPage={currentPage}
                totalPages={totalPages}
                pages={pages}
                extractionProgress={extractionProgress}
                isLoadingDocument={isLoadingDocument}
                needsOcr={needsOcr}
                processingError={processingError}
                speechState={speechState}
                onTogglePlayPause={togglePlayPause}
                onStop={stop}
                onPreviousSentence={previousSentence}
                onNextSentence={nextSentence}
                onJumpToSentence={(idx) => jumpToSentence(idx)}
                onSpeedChange={setSpeed}
                onVoiceChange={setSelectedVoiceId}
                onSelectPage={handleManualPageChange}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
