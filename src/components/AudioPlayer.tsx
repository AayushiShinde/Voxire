import {
  AlertCircle,
  Headphones,
  Loader2,
  Pause,
  Play,
  ScanText,
  SkipBack,
  SkipForward,
  Square,
} from 'lucide-react';
import {
  PLAYBACK_SPEEDS,
  type PdfExtractionProgress,
  type PdfPageContent,
  type PlaybackSpeed,
  type SpeechState,
  type UploadedPdfDocument,
} from '../types';
import { ReadingProgress } from './ReadingProgress';
import { VoiceSelector } from './VoiceSelector';

interface AudioPlayerProps {
  document: UploadedPdfDocument | null;
  currentPage: number;
  totalPages: number;
  pages: PdfPageContent[];
  extractionProgress: PdfExtractionProgress;
  isLoadingDocument: boolean;
  needsOcr: boolean;
  processingError: string | null;
  speechState: SpeechState;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  onVoiceChange: (voiceId: string) => void;
  onSelectPage?: (pageNumber: number) => void;
}

export function AudioPlayer({
  document,
  currentPage,
  totalPages,
  pages,
  extractionProgress,
  isLoadingDocument,
  needsOcr,
  processingError,
  speechState,
  onSpeedChange,
  onVoiceChange,
  onSelectPage,
}: AudioPlayerProps) {
  // Speech synthesis activates in Milestone 3; controls stay disabled until then
  const isTtsImplemented = false;
  const hasPlayableSentences = isTtsImplemented && speechState.totalSentences > 0;
  const isPlaying = speechState.status === 'playing';
  const isExtracting = isLoadingDocument || extractionProgress.status === 'extracting';

  const activePageContent = pages.find((page) => page.pageNumber === currentPage) ?? null;
  const previewSentence = activePageContent?.sentences[0]?.text ?? null;

  const extractionPercent =
    extractionProgress.totalPages > 0
      ? Math.round((extractionProgress.currentPage / extractionProgress.totalPages) * 100)
      : 0;

  return (
    <section
      aria-label="Voxire Audio Player"
      className="flex h-full flex-col gap-5 rounded-3xl border border-[#BF7587]/35 bg-[#FFFBF7] p-4 shadow-[0_20px_50px_-24px_rgba(33,28,29,0.16)] sm:p-6"
    >
      {/* Player Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#BF7587]/25 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#BF7587]/40 bg-[#EAD5D0]/70 text-[#993A8B]">
            <Headphones className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[#A2574F] sm:text-base">
              Voxire Audio Player
            </h2>
            <p className="text-xs text-[#766A66]">
              {!document
                ? 'Waiting for a PDF upload'
                : isExtracting
                  ? 'Extracting document text...'
                  : needsOcr
                    ? 'OCR needed · No selectable text'
                    : speechState.totalSentences > 0
                      ? `${speechState.totalSentences} sentences ready · Speech arrives in Milestone 3`
                      : 'Ready'}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BF7587]/45 bg-[#EAD5D0]/70 px-3 py-1 text-[11px] font-semibold text-[#211C1D]">
          <span
            className={[
              'h-2 w-2 rounded-full',
              isExtracting
                ? 'bg-[#E68057]'
                : speechState.totalSentences > 0
                  ? 'bg-[#993A8B]'
                  : 'bg-[#E68057]',
            ].join(' ')}
            aria-hidden="true"
          />
          {isExtracting
            ? 'Extracting'
            : speechState.totalSentences > 0
              ? 'Text Ready'
              : 'Standby'}
        </span>
      </div>

      {/* Primary Transport Controls */}
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#BF7587]/35 bg-[#F8F1EA] px-4 py-5">
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={!hasPlayableSentences}
            aria-label="Previous sentence"
            title="Sentence playback activates in Milestone 3"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#BF7587]/45 bg-[#FFFBF7] text-[#211C1D] transition hover:border-[#993A8B] hover:bg-[#EAD5D0]/60 focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <SkipBack className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!hasPlayableSentences}
            aria-label={isPlaying ? 'Pause reading' : 'Play reading'}
            title="Audio playback activates in Milestone 3"
            className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#993A8B] text-white shadow-md shadow-[#993A8B]/25 transition hover:bg-[#7D2D71] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isPlaying ? (
              <Pause className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Play className="ml-0.5 h-6 w-6" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            disabled={!hasPlayableSentences}
            aria-label="Next sentence"
            title="Sentence playback activates in Milestone 3"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#BF7587]/45 bg-[#FFFBF7] text-[#211C1D] transition hover:border-[#993A8B] hover:bg-[#EAD5D0]/60 focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!hasPlayableSentences}
            aria-label="Stop reading"
            title="Stop control activates in Milestone 3"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#BF7587]/45 bg-[#FFFBF7] text-[#A2574F] transition hover:border-[#A2574F] hover:bg-[#EAD5D0]/60 focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Square className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Speed Selector */}
        <div className="flex w-full flex-col gap-1.5">
          <span
            id="playback-speed-label"
            className="text-xs font-semibold tracking-wide text-[#A2574F] uppercase"
          >
            Playback Speed
          </span>
          <div
            role="radiogroup"
            aria-labelledby="playback-speed-label"
            className="grid grid-cols-5 gap-1.5 rounded-xl border border-[#BF7587]/35 bg-[#FFFBF7] p-1"
          >
            {PLAYBACK_SPEEDS.map((option) => {
              const selected = speechState.speed === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSpeedChange(option)}
                  className={[
                    'min-h-9 rounded-lg text-xs font-semibold tabular-nums transition focus-visible:outline-2 focus-visible:outline-[#993A8B]',
                    selected
                      ? 'bg-[#993A8B] text-white shadow-sm'
                      : 'text-[#211C1D] hover:bg-[#EAD5D0]/70',
                  ].join(' ')}
                >
                  {option}x
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Voice Selector */}
      <VoiceSelector
        voices={speechState.voices}
        selectedVoiceId={speechState.selectedVoiceId}
        onSelectVoice={onVoiceChange}
        isSupported={speechState.isSupported}
      />

      {/* Reading Progress */}
      <ReadingProgress
        currentPage={currentPage}
        totalPages={totalPages}
        currentSentenceIndex={speechState.currentSentenceIndex}
        totalSentences={speechState.totalSentences}
        hasActivePlayback={isPlaying || speechState.status === 'paused'}
      />

      {/* Current Sentence & Extracted Text Reading Panel */}
      <div className="flex flex-1 flex-col gap-3">
        <div className="rounded-2xl border border-[#BF7587]/45 bg-[#EAD5D0]/55 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold tracking-wide text-[#A2574F] uppercase">
              {previewSentence ? `Page ${currentPage} Opening Sentence` : 'Current Sentence'}
            </p>
            {previewSentence && (
              <span className="text-[11px] font-medium text-[#766A66]">TTS in Milestone 3</span>
            )}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#211C1D]">
            {processingError
              ? 'Text preview unavailable until a valid PDF is loaded.'
              : needsOcr
                ? 'No selectable text detected. OCR is required for scanned documents.'
                : previewSentence
                  ? previewSentence
                  : document
                    ? 'Extracting sentence stream from your PDF...'
                    : 'Upload a PDF to prepare its sentences for calm, natural read-aloud playback.'}
          </p>
        </div>

        <div
          aria-label="Extracted text reading panel"
          className="voxire-scroll flex-1 max-h-[420px] min-h-[200px] overflow-y-auto rounded-2xl border border-[#BF7587]/35 bg-[#F8F1EA] p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#BF7587]/25 pb-2.5">
            <p className="text-[11px] font-bold tracking-wide text-[#A2574F] uppercase">
              Text Reading Panel
            </p>
            {totalPages > 0 && (
              <span className="text-xs font-medium text-[#766A66] tabular-nums">
                Viewing Page {currentPage} of {totalPages}
              </span>
            )}
          </div>

          {!document && (
            <p className="mt-3 text-sm leading-7 text-[#766A66]">
              No document text extracted yet. Upload a PDF to read its reconstructed paragraphs
              page by page.
            </p>
          )}

          {document && processingError && (
            <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#A2574F]/45 bg-[#FFFBF7] p-3.5 text-sm text-[#211C1D]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#A2574F]" aria-hidden="true" />
              <p>{processingError}</p>
            </div>
          )}

          {document && !processingError && isExtracting && (
            <div role="status" aria-live="polite" className="mt-4 flex flex-col gap-2.5">
              <div className="flex items-center gap-2 text-sm font-medium text-[#A2574F]">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>
                  {extractionProgress.totalPages > 0
                    ? `Extracting text from page ${extractionProgress.currentPage} of ${extractionProgress.totalPages}...`
                    : 'Preparing PDF text extraction...'}
                </span>
              </div>
              {extractionProgress.totalPages > 0 && (
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAD5D0]">
                  <div
                    className="h-full rounded-full bg-[#E68057] transition-all duration-200"
                    style={{ width: `${extractionPercent}%` }}
                  />
                </div>
              )}
            </div>
          )}

          {document && !processingError && !isExtracting && needsOcr && (
            <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-[#E68057] bg-[#EAD5D0]/55 p-3.5 text-sm text-[#211C1D]">
              <ScanText className="mt-0.5 h-4 w-4 shrink-0 text-[#A2574F]" aria-hidden="true" />
              <p className="leading-relaxed">
                No selectable text was found in this PDF. It appears to be a scanned or image-only
                document and requires OCR before text can be displayed.
              </p>
            </div>
          )}

          {document && !processingError && !isExtracting && !needsOcr && pages.length > 0 && (
            <div className="mt-4 space-y-6">
              {pages.map((page) => {
                const isActivePage = page.pageNumber === currentPage;
                return (
                  <article
                    key={page.pageNumber}
                    aria-label={`Extracted text for page ${page.pageNumber}`}
                    className={[
                      'rounded-xl border p-4 transition-colors',
                      isActivePage
                        ? 'border-[#993A8B]/45 bg-[#FFFBF7] shadow-sm'
                        : 'border-[#BF7587]/25 bg-[#FFFBF7]/65',
                    ].join(' ')}
                  >
                    <header className="mb-3 flex items-center justify-between gap-2 border-b border-[#BF7587]/20 pb-2">
                      <button
                        type="button"
                        onClick={() => onSelectPage?.(page.pageNumber)}
                        className="font-display text-xs font-bold tracking-wide text-[#A2574F] uppercase transition hover:text-[#993A8B] focus-visible:outline-2 focus-visible:outline-[#993A8B]"
                      >
                        Page {page.pageNumber}
                      </button>
                      {isActivePage && (
                        <span className="rounded-full bg-[#993A8B] px-2 py-0.5 text-[10px] font-semibold text-white">
                          Current Page
                        </span>
                      )}
                    </header>

                    {page.hasSelectableText ? (
                      <div className="space-y-3 text-[15px] leading-7 text-[#211C1D]">
                        {page.paragraphs.map((paragraph, idx) => (
                          <p key={`${page.pageNumber}-p-${idx}`}>{paragraph}</p>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs italic text-[#766A66]">
                        No selectable text on this page (may contain only images or whitespace).
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
