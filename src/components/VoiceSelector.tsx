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
          className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#A2574F] uppercase"
        >
          <Volume2 className="h-3.5 w-3.5 text-[#993A8B]" aria-hidden="true" />
          Voice
        </label>
        <span className="text-[11px] font-medium text-[#766A66]">
          {!isSupported
            ? 'Web Speech unavailable'
            : hasVoices
              ? `${voices.length} ${voices.length === 1 ? 'voice' : 'voices'} available`
              : 'Waiting for browser voices'}
        </span>
      </div>

      <select
        id={selectId}
        value={selectedVoiceId ?? ''}
        disabled={disabled || !isSupported || !hasVoices}
        onChange={(event) => onSelectVoice(event.target.value)}
        className="min-h-11 w-full rounded-xl border border-[#BF7587]/45 bg-[#F8F1EA] px-3.5 py-2 text-sm font-medium text-[#211C1D] transition focus-visible:outline-2 focus-visible:outline-[#993A8B] disabled:cursor-not-allowed disabled:opacity-65"
      >
        {!isSupported ? (
          <option value="">Speech synthesis not supported in this browser</option>
        ) : !hasVoices ? (
          <option value="">No browser voices available</option>
        ) : (
          voices.map((voice) => (
            <option key={voice.id} value={voice.id}>
              {voice.name} ({voice.lang}){voice.isLocal ? '' : ' · Network'}
            </option>
          ))
        )}
      </select>
    </div>
  );
}
