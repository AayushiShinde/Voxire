interface ReadingProgressProps {
  currentPage: number;
  totalPages: number;
  currentSentenceIndex: number;
  totalSentences: number;
}

export function ReadingProgress({
  currentPage,
  totalPages,
  currentSentenceIndex,
  totalSentences,
}: ReadingProgressProps) {
  const percent =
    totalSentences > 0
      ? Math.min(100, Math.round(((currentSentenceIndex + 1) / totalSentences) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-indigo-400/15 bg-[#080c1d]/75 p-3.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold tracking-wide text-slate-300 uppercase">
          Reading Progress
        </span>
        <span className="font-semibold tabular-nums text-violet-300">{percent}%</span>
      </div>

      <div
        role="progressbar"
        aria-label="Document reading progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-400 transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
        <span>Page {totalPages > 0 ? `${currentPage} of ${totalPages}` : '—'}</span>
        <span>
          Sentence {totalSentences > 0 ? `${currentSentenceIndex + 1} of ${totalSentences}` : '—'}
        </span>
      </div>
    </div>
  );
}

