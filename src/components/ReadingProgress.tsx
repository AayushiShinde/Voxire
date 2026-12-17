interface ReadingProgressProps {
  currentPage: number;
  totalPages: number;
  currentSentenceIndex: number;
  totalSentences: number;
  hasActivePlayback?: boolean;
}

export function ReadingProgress({
  currentPage,
  totalPages,
  currentSentenceIndex,
  totalSentences,
  hasActivePlayback = false,
}: ReadingProgressProps) {
  const percent = hasActivePlayback && totalSentences > 0
    ? Math.min(100, Math.round(((currentSentenceIndex + 1) / totalSentences) * 100))
    : totalPages > 0
      ? Math.min(100, Math.round((currentPage / totalPages) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-[#BF7587]/35 bg-[#F8F1EA] p-4">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold tracking-wide text-[#A2574F] uppercase">
          {hasActivePlayback ? 'Reading Progress' : 'Document Progress'}
        </span>
        <span className="font-bold tabular-nums text-[#A2574F]">{percent}%</span>
      </div>

      <div
        role="progressbar"
        aria-label="Document reading progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAD5D0]"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#E68057] via-[#E68057] to-[#A2574F] transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-xs font-medium text-[#766A66] tabular-nums">
        <span>Page {totalPages > 0 ? `${currentPage} of ${totalPages}` : '—'}</span>
        <span>
          {totalSentences > 0
            ? hasActivePlayback
              ? `Sentence ${currentSentenceIndex + 1} of ${totalSentences}`
              : `${totalSentences} ${totalSentences === 1 ? 'sentence' : 'sentences'} extracted`
            : 'Sentence —'}
        </span>
      </div>
    </div>
  );
}
