import {
  Headphones,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
} from 'lucide-react';
import {
  PLAYBACK_SPEEDS,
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
  speechState: SpeechState;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  onVoiceChange: (voiceId: string) => void;
}

export function AudioPlayer({
  document,
  currentPage,
  totalPages,
  speechState,
  onSpeedChange,
  onVoiceChange,
}: AudioPlayerProps) {
  const hasPlayableSentences = speechState.totalSentences > 0;
  const isPlaying = speechState.status === 'playing';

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
              {document
                ? 'Document staged · Speech engine activates in Milestone 3'
                : 'Waiting for a PDF upload'}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BF7587]/45 bg-[#EAD5D0]/70 px-3 py-1 text-[11px] font-semibold text-[#211C1D]">
          <span
            className={[
              'h-2 w-2 rounded-full',
              hasPlayableSentences ? 'bg-[#993A8B]' : 'bg-[#E68057]',
            ].join(' ')}
            aria-hidden="true"
          />
          {hasPlayableSentences ? (isPlaying ? 'Playing' : 'Ready') : 'Standby'}
        </span>
      </div>

      {/* Primary Transport Controls */}
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-[#BF7587]/35 bg-[#F8F1EA] px-4 py-5">
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={!hasPlayableSentences}
            aria-label="Previous sentence"
            title={
              hasPlayableSentences
                ? 'Previous sentence'
                : 'Sentence playback activates in Milestone 3'
            }
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#BF7587]/45 bg-[#FFFBF7] text-[#211C1D] transition hover:border-[#993A8B] hover:bg-[#EAD5D0]/60 focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <SkipBack className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!hasPlayableSentences}
            aria-label={isPlaying ? 'Pause reading' : 'Play reading'}
            title={
              hasPlayableSentences
                ? isPlaying
                  ? 'Pause'
                  : 'Play'
                : 'Audio playback activates in Milestone 3'
            }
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
            title={
              hasPlayableSentences
                ? 'Next sentence'
                : 'Sentence playback activates in Milestone 3'
            }
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#BF7587]/45 bg-[#FFFBF7] text-[#211C1D] transition hover:border-[#993A8B] hover:bg-[#EAD5D0]/60 focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!hasPlayableSentences}
            aria-label="Stop reading"
            title={hasPlayableSentences ? 'Stop reading' : 'Stop control activates in Milestone 3'}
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
      />

      {/* Current Sentence & Text Reading Panel */}
      <div className="flex flex-1 flex-col gap-3">
        <div className="rounded-2xl border border-[#BF7587]/45 bg-[#EAD5D0]/55 p-4">
          <p className="text-[11px] font-bold tracking-wide text-[#A2574F] uppercase">
            Current Sentence
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#211C1D]">
            {document
              ? 'Sentence-level display will appear once text extraction (Milestone 2) and speech playback (Milestone 3) are enabled.'
              : 'Upload a PDF to prepare its sentences for calm, natural read-aloud playback.'}
          </p>
        </div>

        <div
          aria-label="Extracted text reading panel"
          className="voxire-scroll flex-1 min-h-[150px] overflow-y-auto rounded-2xl border border-[#BF7587]/35 bg-[#F8F1EA] p-4"
        >
          <p className="text-[11px] font-bold tracking-wide text-[#A2574F] uppercase">
            Text Reading Panel
          </p>
          <p className="mt-2 text-sm leading-7 text-[#4E4240]">
            {document
              ? `"${document.name}" is staged. Page-by-page extracted text and synchronized sentence highlighting will appear here across Milestones 2 and 5.`
              : 'No document text extracted yet. Supported PDFs preserve paragraph and sentence reading order for effortless long-form listening.'}
          </p>
        </div>
      </div>
    </section>
  );
}
