import { useId } from 'react';
import { Volume2 } from 'lucide-react';
import type { VoiceOption } from '../types';

interface VoiceSelectorProps {
  voices: VoiceOption[];
  selectedVoiceId: string | null;
  onSelectVoice: (voiceId: string) => void;
  isSupported: boolean;
  disabled?: boolean;
}

export function VoiceSelector({
  voices,
  selectedVoiceId,
  onSelectVoice,
  isSupported,
  disabled = false,
}: VoiceSelectorProps) {
  const selectId = useId();
  const hasVoices = voices.length > 0;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={selectId}
          className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-300 uppercase"
        >
          <Volume2 className="h-3.5 w-3.5 text-violet-400" aria-hidden="true" />
          Voice
        </label>
        <span className="text-[11px] text-slate-400">
          {!isSupported
            ? 'Web Speech unavailable'
            : hasVoices
              ? `${voices.length} available`
              : 'Milestone 3–4'}
        </span>
      </div>

      <select
        id={selectId}
        value={selectedVoiceId ?? ''}
        disabled={disabled || !hasVoices}
        onChange={(event) => onSelectVoice(event.target.value)}
        className="min-h-11 w-full rounded-xl border border-indigo-400/20 bg-[#080c1d]/90 px-3.5 py-2 text-sm text-slate-200 transition focus-visible:outline-2 focus-visible:outline-violet-400 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {!isSupported ? (
          <option value="">Speech synthesis not supported in this browser</option>
        ) : !hasVoices ? (
          <option value="">Browser voices load in Milestone 3–4</option>
        ) : (
          voices.map((voice) => (
            <option key={voice.id} value={voice.id}>
              {voice.name} ({voice.lang})
            </option>
          ))
        )}
      </select>
    </div>
  );
}

