import type {
  PlaybackSpeed,
  SpeechEngineCapabilities,
  VoiceOption,
} from '../types';

export interface SpeechCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onError?: (message: string) => void;
}

/**
 * Modular speech engine contract so the browser Web Speech API can be
 * swapped or extended with a backend-proxied neural TTS provider later
 * without exposing API keys in frontend code.
 */
export interface SpeechEngine {
  readonly capabilities: SpeechEngineCapabilities;
  isSupported(): boolean;
  getVoices(): VoiceOption[];
  subscribeVoicesChanged(listener: (voices: VoiceOption[]) => void): () => void;
  speak(
    text: string,
    options: { speed: PlaybackSpeed; voiceId: string | null },
    callbacks?: SpeechCallbacks,
  ): void;
  pause(): void;
  resume(): void;
  stop(): void;
}

/**
 * Milestone 1 scaffold for the speech service.
 * Full Web Speech API playback will be implemented in Milestone 3 & Milestone 4.
 */
export function isWebSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

