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

export function isWebSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

function toVoiceId(voice: SpeechSynthesisVoice): string {
  return voice.voiceURI || `${voice.name}::${voice.lang}`;
}

function mapSpeechError(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
      return 'Audio playback was blocked by the browser. Interact with the page and press Play again.';
    case 'audio-busy':
      return 'The browser speech synthesizer is busy. Please try again in a moment.';
    case 'network':
      return 'This voice requires an active network connection. Try selecting a local voice.';
    case 'synthesis-unavailable':
    case 'language-unavailable':
    case 'voice-unavailable':
      return 'The selected browser voice is unavailable. Please choose another voice.';
    default:
      return `Speech synthesis error (${errorCode || 'unknown'}).`;
  }
}

export interface WebSpeechEngineDeps {
  synth?: SpeechSynthesis | null;
  UtteranceCtor?: typeof SpeechSynthesisUtterance | null;
}

/**
 * Browser Web Speech API implementation of SpeechEngine.
 * Uses an active utterance token to prevent stale cancel/end events from
 * triggering unintended sentence transitions.
 */
export class WebSpeechEngine implements SpeechEngine {
  readonly capabilities: SpeechEngineCapabilities = {
    supportsPauseResume: true,
    supportsWordBoundary: false,
    supportsRateChange: true,
    providerName: 'Browser Web Speech API',
  };

  private readonly customSynth?: SpeechSynthesis | null;
  private readonly customUtteranceCtor?: typeof SpeechSynthesisUtterance | null;
  private activeToken = 0;

  constructor(deps: WebSpeechEngineDeps = {}) {
    this.customSynth = deps.synth;
    this.customUtteranceCtor = deps.UtteranceCtor;
  }

  private getSynth(): SpeechSynthesis | null {
    if (this.customSynth !== undefined) {
      return this.customSynth;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      return window.speechSynthesis;
    }
    return null;
  }

  private getUtteranceCtor(): typeof SpeechSynthesisUtterance | null {
    if (this.customUtteranceCtor !== undefined) {
      return this.customUtteranceCtor;
    }
    if (typeof window !== 'undefined' && typeof window.SpeechSynthesisUtterance === 'function') {
      return window.SpeechSynthesisUtterance;
    }
    return null;
  }

  isSupported(): boolean {
    return Boolean(this.getSynth() && this.getUtteranceCtor());
  }

  getVoices(): VoiceOption[] {
    const synth = this.getSynth();
    if (!synth || typeof synth.getVoices !== 'function') {
      return [];
    }

    const rawVoices = synth.getVoices() ?? [];
    const seenIds = new Set<string>();
    const options: VoiceOption[] = [];

    for (const voice of rawVoices) {
      const id = toVoiceId(voice);
      if (seenIds.has(id)) {
        continue;
      }
      seenIds.add(id);
      options.push({
        id,
        name: voice.name,
        lang: voice.lang,
        isLocal: Boolean(voice.localService),
        isDefault: Boolean(voice.default),
        provider: 'web-speech',
      });
    }

    options.sort((a, b) => {
      if (a.isDefault !== b.isDefault) {
        return a.isDefault ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });

    return options;
  }

  subscribeVoicesChanged(listener: (voices: VoiceOption[]) => void): () => void {
    const synth = this.getSynth();
    if (!synth) {
      return () => {};
    }

    const handleVoicesChanged = () => {
      listener(this.getVoices());
    };

    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', handleVoicesChanged);
      return () => {
        synth.removeEventListener?.('voiceschanged', handleVoicesChanged);
      };
    }

    const previousHandler = synth.onvoiceschanged;
    synth.onvoiceschanged = handleVoicesChanged;
    return () => {
      if (synth.onvoiceschanged === handleVoicesChanged) {
        synth.onvoiceschanged = previousHandler ?? null;
      }
    };
  }

  speak(
    text: string,
    options: { speed: PlaybackSpeed; voiceId: string | null },
    callbacks?: SpeechCallbacks,
  ): void {
    const synth = this.getSynth();
    const UtteranceCtor = this.getUtteranceCtor();
    if (!synth || !UtteranceCtor) {
      callbacks?.onError?.('Web Speech API is not supported in this browser.');
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) {
      callbacks?.onEnd?.();
      return;
    }

    this.activeToken += 1;
    const token = this.activeToken;

    try {
      synth.cancel();
    } catch {
      // Ignore cancel errors on idle synthesizers
    }

    const utterance = new UtteranceCtor(trimmed);
    utterance.rate = options.speed;

    if (options.voiceId && typeof synth.getVoices === 'function') {
      const matchedVoice = synth
        .getVoices()
        .find((voice) => toVoiceId(voice) === options.voiceId);
      if (matchedVoice) {
        utterance.voice = matchedVoice;
        if (matchedVoice.lang) {
          utterance.lang = matchedVoice.lang;
        }
      }
    }

    utterance.onstart = () => {
      if (token === this.activeToken) {
        callbacks?.onStart?.();
      }
    };

    utterance.onend = () => {
      if (token === this.activeToken) {
        callbacks?.onEnd?.();
      }
    };

    utterance.onpause = () => {
      if (token === this.activeToken) {
        callbacks?.onPause?.();
      }
    };

    utterance.onresume = () => {
      if (token === this.activeToken) {
        callbacks?.onResume?.();
      }
    };

    utterance.onerror = (event) => {
      if (token !== this.activeToken) {
        return;
      }
      const errorCode = event?.error ?? '';
      if (errorCode === 'interrupted' || errorCode === 'canceled') {
        return;
      }
      callbacks?.onError?.(mapSpeechError(errorCode));
    };

    synth.speak(utterance);
  }

  pause(): void {
    const synth = this.getSynth();
    if (!synth) {
      return;
    }
    if (synth.speaking && !synth.paused) {
      synth.pause();
    }
  }

  resume(): void {
    const synth = this.getSynth();
    if (!synth) {
      return;
    }
    if (synth.paused) {
      synth.resume();
    }
  }

  stop(): void {
    this.activeToken += 1;
    const synth = this.getSynth();
    if (!synth) {
      return;
    }
    try {
      synth.cancel();
    } catch {
      // Ignore cancel errors during cleanup
    }
  }
}

export function createDefaultSpeechEngine(): SpeechEngine {
  return new WebSpeechEngine();
}
