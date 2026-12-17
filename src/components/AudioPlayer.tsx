import { Fragment, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  Headphones,
  Info,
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
  type PdfSentence,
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
  onTogglePlayPause: () => void;
  onStop: () => void;
  onPreviousSentence: () => void;
  onNextSentence: () => void;
  onJumpToSentence: (globalIndex: number) => void;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  onVoiceChange: (voiceId: string) => void;
  onSelectPage?: (pageNumber: number) => void;
}

function groupSentencesByParagraph(sentences: PdfSentence[]): PdfSentence[][] {
  const groups: PdfSentence[][] = [];
  let currentGroupKey: number | null = null;

  for (const sentence of sentences) {
    const key = sentence.paragraphIndex ?? 0;
    if (currentGroupKey !== key || groups.length === 0) {
      groups.push([sentence]);
      currentGroupKey = key;
    } else {
      groups[groups.length - 1].push(sentence);
    }
  }

  return groups;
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
  onTogglePlayPause,
  onStop,
  onPreviousSentence,
  onNextSentence,
  onJumpToSentence,
  onSpeedChange,
  onVoiceChange,
  onSelectPage,
}: AudioPlayerProps) {
  const activeSentenceRef = useRef<HTMLButtonElement | null>(null);

  const allSentences = useMemo(() => pages.flatMap((page) => page.sentences), [pages]);

  const isExtracting = isLoadingDocument || extractionProgress.status === 'extracting';
  const isPlaying = speechState.status === 'playing';
  const isPaused = speechState.status === 'paused';
  const hasActivePlayback = isPlaying || isPaused;
  const hasPlayableSentences =
    allSentences.length > 0 && !isExtracting && !processingError && !needsOcr;
  const canSpeak = hasPlayableSentences && speechState.isSupported;

  const activeSentence = allSentences[speechState.currentSentenceIndex] ?? null;

  const extractionPercent =
    extractionProgress.totalPages > 0
      ? Math.round((extractionProgress.currentPage / extractionProgress.totalPages) * 100)
      : 0;

  // Keep the highlighted sentence scrolled gently into view during playback
  useEffect(() => {
    if (!hasActivePlayback) {
      return;
    }
    const target = activeSentenceRef.current;
    if (!target || typeof target.scrollIntoView !== 'function') {
      return;
    }
    const reduceMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    target.scrollIntoView({
      block: 'nearest',
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }, [hasActivePlayback, speechState.currentSentenceIndex]);

  const statusBadgeText = isExtracting
    ? 'Extracting'
    : isPlaying
      ? 'Speaking'
      : isPaused
        ? 'Paused'
        : speechState.status === 'error'
          ? 'Speech Error'
          : hasPlayableSentences
            ? 'Ready'
            : 'Standby';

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
                    : !speechState.isSupported
                      ? 'Web Speech API unavailable in this browser'
                      : allSentences.length > 0
                        ? `${allSentences.length} sentences ready · ${speechState.speed}x speed`
                        : 'Ready'}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BF7587]/45 bg-[#EAD5D0]/70 px-3 py-1 text-[11px] font-semibold text-[#211C1D]">
          <span
            className={[
              'h-2 w-2 rounded-full',
              isPlaying
                ? 'animate-pulse bg-[#993A8B]'
                : isPaused || hasPlayableSentences
                  ? 'bg-[#993A8B]'
                  : 'bg-[#E68057]',
            ].join(' ')}
            aria-hidden="true"
          />
          {statusBadgeText}
        </span>
      </div>

      {/* Primary Transport Controls */}
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#BF7587]/35 bg-[#F8F1EA] px-4 py-5">
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={!canSpeak || speechState.currentSentenceIndex <= 0}
            onClick={onPreviousSentence}
            aria-label="Previous sentence"
            title="Previous sentence"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#BF7587]/45 bg-[#FFFBF7] text-[#211C1D] transition hover:border-[#993A8B] hover:bg-[#EAD5D0]/60 focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <SkipBack className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!canSpeak}
            onClick={onTogglePlayPause}
            aria-label={isPlaying ? 'Pause reading' : isPaused ? 'Resume reading' : 'Play reading'}
            title={isPlaying ? 'Pause' : isPaused ? 'Resume' : 'Play'}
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
            disabled={!canSpeak || speechState.currentSentenceIndex >= allSentences.length - 1}
            onClick={onNextSentence}
            aria-label="Next sentence"
            title="Next sentence"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#BF7587]/45 bg-[#FFFBF7] text-[#211C1D] transition hover:border-[#993A8B] hover:bg-[#EAD5D0]/60 focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!canSpeak || (!hasActivePlayback && speechState.status !== 'error')}
            onClick={onStop}
            aria-label="Stop reading"
            title="Stop reading"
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

      {speechState.error && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-2.5 rounded-2xl border border-[#A2574F] bg-[#F8F1EA] p-3.5 text-xs text-[#211C1D]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#A2574F]" aria-hidden="true" />
          <p>{speechState.error}</p>
        </div>
      )}

      {/* Reading Progress */}
      <ReadingProgress
        currentPage={currentPage}
        totalPages={totalPages}
        currentSentenceIndex={speechState.currentSentenceIndex}
        totalSentences={allSentences.length}
        hasActivePlayback={hasActivePlayback}
      />

      {/* Current Sentence & Synchronized Reading Panel */}
      <div className="flex flex-1 flex-col gap-3">
        <div
          aria-live="polite"
          className="rounded-2xl border border-[#BF7587]/45 bg-[#EAD5D0]/55 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold tracking-wide text-[#A2574F] uppercase">
              Current Sentence
            </p>
            {activeSentence && (
              <span className="text-[11px] font-semibold text-[#766A66] tabular-nums">
                Sentence {speechState.currentSentenceIndex + 1} of {allSentences.length} · Page{' '}
                {activeSentence.pageNumber}
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed font-medium text-[#211C1D]">
            {processingError
              ? 'Text preview unavailable until a valid PDF is loaded.'
              : needsOcr
                ? 'No selectable text detected. OCR is required for scanned documents.'
                : activeSentence
                  ? activeSentence.text
                  : document
                    ? 'Extracting sentence stream from your PDF...'
                    : 'Upload a PDF to prepare its sentences for calm, natural read-aloud playback.'}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#766A66]">
            <Info className="h-3.5 w-3.5 shrink-0 text-[#A2574F]" aria-hidden="true" />
            <span>
              Sentence-level browser Web Speech sync (word-level timing depends on browser voice).
            </span>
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
              page by page, or click any sentence to jump straight to it.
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
                const paragraphGroups = groupSentencesByParagraph(page.sentences);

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
                        {paragraphGroups.map((group, pIdx) => (
                          <p key={`${page.pageNumber}-p-${pIdx}`}>
                            {group.map((sentence, sIdx) => {
                              const isCurrentSentence =
                                sentence.globalIndex === speechState.currentSentenceIndex;

                              return (
                                <Fragment key={sentence.id}>
                                  {sIdx > 0 && ' '}
                                  <button
                                    ref={isCurrentSentence ? activeSentenceRef : undefined}
                                    type="button"
                                    data-sentence-index={sentence.globalIndex}
                                    aria-current={isCurrentSentence ? 'true' : undefined}
                                    onClick={() => onJumpToSentence(sentence.globalIndex)}
                                    className={[
                                      'inline cursor-pointer rounded px-1 py-0.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#993A8B]',
                                      isCurrentSentence && hasActivePlayback
                                        ? 'bg-[#E68057]/30 font-medium text-[#211C1D] ring-1 ring-[#A2574F]/55'
                                        : isCurrentSentence
                                          ? 'bg-[#EAD5D0]/80 text-[#211C1D] ring-1 ring-[#BF7587]/50'
                                          : 'hover:bg-[#EAD5D0]/55',
                                    ].join(' ')}
                                  >
                                    {sentence.text}
                                  </button>
                                </Fragment>
                              );
                            })}
                          </p>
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
