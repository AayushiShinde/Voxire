import {
  Headphones,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
} from 'lucide-react';
import { PLAYBACK_SPEEDS, type PlaybackSpeed, type SpeechState, type UploadedPdfDocument } from '../types';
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
      className="flex h-full flex-col gap-5 rounded-2xl border border-indigo-400/15 bg-gradient-to-b from-[#111635]/95 via-[#0d122b]/95 to-[#0a0d1f]/95 p-4 shadow-2xl shadow-black/40 sm:p-5"
    >
      {/* Player Header */}
      <div className="flex items-center justify-between gap-3 border-b border-indigo-400/15 pb-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600/30 to-purple-500/20 text-violet-300 ring-1 ring-violet-400/30">
            <Headphones className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-100 sm:text-base">
              Voxire Audio Player
            </h2>
            <p className="text-xs text-slate-400">
              {document ? 'Document loaded · Speech engine activates in Milestone 3' : 'Waiting for a PDF upload'}
            </p>
          </div>
        </div>

        <span className="rounded-full border border-violet-400/25 bg-violet-500/10 px-2.5 py-1 text-[11px] font-medium text-violet-200">
          {hasPlayableSentences ? (isPlaying ? 'Playing' : 'Ready') : 'Standby'}
        </span>
      </div>

      {/* Primary Transport Controls */}
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-indigo-400/15 bg-[#080c1d]/70 px-4 py-5">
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
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-400/20 bg-[#101633] text-slate-200 transition hover:border-violet-400/50 hover:bg-violet-500/15 focus-visible:outline-2 focus-visible:outline-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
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
            className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-purple-600 text-white shadow-lg shadow-violet-950/60 transition hover:from-violet-500 hover:to-purple-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 disabled:cursor-not-allowed disabled:opacity-45"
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
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-400/20 bg-[#101633] text-slate-200 transition hover:border-violet-400/50 hover:bg-violet-500/15 focus-visible:outline-2 focus-visible:outline-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={!hasPlayableSentences}
            aria-label="Stop reading"
            title={
              hasPlayableSentences ? 'Stop reading' : 'Stop control activates in Milestone 3'
            }
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-400/20 bg-[#101633] text-slate-300 transition hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-200 focus-visible:outline-2 focus-visible:outline-violet-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Square className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Speed Selector */}
        <div className="flex w-full flex-col gap-1.5">
          <span
            id="playback-speed-label"
            className="text-xs font-semibold tracking-wide text-slate-300 uppercase"
          >
            Playback Speed
          </span>
          <div
            role="radiogroup"
            aria-labelledby="playback-speed-label"
            className="grid grid-cols-5 gap-1.5 rounded-xl border border-indigo-400/15 bg-[#0a0f24] p-1"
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
                    'min-h-9 rounded-lg text-xs font-semibold tabular-nums transition focus-visible:outline-2 focus-visible:outline-violet-400',
                    selected
                      ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-violet-500/15 hover:text-white',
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
        <div className="rounded-xl border border-violet-400/20 bg-violet-950/25 p-3.5">
          <p className="text-[11px] font-semibold tracking-wide text-violet-300 uppercase">
            Current Sentence
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">
            {document
              ? 'Sentence-level display will appear once text extraction (Milestone 2) and speech playback (Milestone 3) are enabled.'
              : 'Upload a PDF on the left to prepare its sentences for read-aloud playback.'}
          </p>
        </div>

        <div
          aria-label="Extracted text reading panel"
          className="voxire-scroll flex-1 min-h-[150px] overflow-y-auto rounded-xl border border-indigo-400/15 bg-[#080c1d]/75 p-4"
        >
          <p className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
            Text Reading Panel
          </p>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">
            {document
              ? `"${document.name}" is staged. Page-by-page extracted text and synchronized sentence highlighting will appear here across Milestones 2 and 5.`
              : 'No document text extracted yet. Supported PDFs preserve paragraph and sentence reading order.'}
          </p>
        </div>
      </div>
    </section>
  );
}

