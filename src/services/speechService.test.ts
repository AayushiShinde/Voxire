import { describe, expect, it, vi } from 'vitest';
import { WebSpeechEngine } from './speechService';

interface MockUtterance {
  text: string;
  rate: number;
  lang: string;
  voice: SpeechSynthesisVoice | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onpause: (() => void) | null;
  onresume: (() => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
}

function createFakeSpeechEnv() {
  const spokenUtterances: MockUtterance[] = [];
  const listeners = new Set<() => void>();
  let voices: SpeechSynthesisVoice[] = [
    {
      name: 'Zara Natural',
      lang: 'en-US',
      voiceURI: 'zara-en-us',
      localService: true,
      default: false,
    } as SpeechSynthesisVoice,
    {
      name: 'Aria Default',
      lang: 'en-GB',
      voiceURI: 'aria-en-gb',
      localService: false,
      default: true,
    } as SpeechSynthesisVoice,
  ];

  const mockSynth = {
    speaking: false,
    paused: false,
    pending: false,
    getVoices: vi.fn(() => voices),
    speak: vi.fn((u: MockUtterance) => {
      mockSynth.speaking = true;
      mockSynth.paused = false;
      spokenUtterances.push(u);
    }),
    cancel: vi.fn(() => {
      mockSynth.speaking = false;
      mockSynth.paused = false;
    }),
    pause: vi.fn(() => {
      mockSynth.paused = true;
    }),
    resume: vi.fn(() => {
      mockSynth.paused = false;
    }),
    addEventListener: vi.fn((event: string, cb: () => void) => {
      if (event === 'voiceschanged') {
        listeners.add(cb);
      }
    }),
    removeEventListener: vi.fn((event: string, cb: () => void) => {
      if (event === 'voiceschanged') {
        listeners.delete(cb);
      }
    }),
    onvoiceschanged: null,
    dispatchEvent: vi.fn(),
  };

  const synth = mockSynth as unknown as SpeechSynthesis;

  class FakeUtterance {
    text: string;
    rate = 1;
    lang = '';
    voice: SpeechSynthesisVoice | null = null;
    onstart: (() => void) | null = null;
    onend: (() => void) | null = null;
    onpause: (() => void) | null = null;
    onresume: (() => void) | null = null;
    onerror: ((ev: { error: string }) => void) | null = null;

    constructor(text: string) {
      this.text = text;
    }
  }

  return {
    synth,
    UtteranceCtor: FakeUtterance as unknown as typeof SpeechSynthesisUtterance,
    spokenUtterances,
    setVoices(next: SpeechSynthesisVoice[]) {
      voices = next;
      listeners.forEach((cb) => cb());
    },
  };
}

describe('WebSpeechEngine', () => {
  it('detects support cleanly', () => {
    const { synth, UtteranceCtor } = createFakeSpeechEnv();
    const supportedEngine = new WebSpeechEngine({ synth, UtteranceCtor });
    expect(supportedEngine.isSupported()).toBe(true);

    const unsupportedEngine = new WebSpeechEngine({ synth: null, UtteranceCtor: null });
    expect(unsupportedEngine.isSupported()).toBe(false);
  });

  it('lists and sorts browser voices with default first and handles voiceschanged', () => {
    const env = createFakeSpeechEnv();
    const engine = new WebSpeechEngine({ synth: env.synth, UtteranceCtor: env.UtteranceCtor });

    const initial = engine.getVoices();
    expect(initial.map((v) => v.name)).toEqual(['Aria Default', 'Zara Natural']);
    expect(initial[0].isDefault).toBe(true);

    const onVoices = vi.fn();
    const unsubscribe = engine.subscribeVoicesChanged(onVoices);
    env.setVoices([
      {
        name: 'Leo Spanish',
        lang: 'es-ES',
        voiceURI: 'leo-es',
        localService: true,
        default: false,
      } as SpeechSynthesisVoice,
    ]);

    expect(onVoices).toHaveBeenCalledTimes(1);
    expect(onVoices.mock.calls[0][0][0].name).toBe('Leo Spanish');

    unsubscribe();
    env.setVoices([]);
    expect(onVoices).toHaveBeenCalledTimes(1);
  });

  it('speaks with speed and voice, and ignores stale callbacks after cancel/stop', () => {
    const env = createFakeSpeechEnv();
    const engine = new WebSpeechEngine({ synth: env.synth, UtteranceCtor: env.UtteranceCtor });

    const firstEnd = vi.fn();
    const secondEnd = vi.fn();

    engine.speak('Sentence one.', { speed: 1.25, voiceId: 'zara-en-us' }, { onEnd: firstEnd });
    const firstUtterance = env.spokenUtterances[0];
    expect(firstUtterance.rate).toBe(1.25);
    expect(firstUtterance.voice?.voiceURI).toBe('zara-en-us');

    // Start a second utterance before the first finishes -> first's late onend must be ignored
    engine.speak('Sentence two.', { speed: 1.5, voiceId: 'aria-en-gb' }, { onEnd: secondEnd });
    firstUtterance.onend?.();
    expect(firstEnd).not.toHaveBeenCalled();

    // Active utterance fires onend normally
    env.spokenUtterances[1].onend?.();
    expect(secondEnd).toHaveBeenCalledTimes(1);

    // Stopping invalidates active utterance callbacks
    const thirdEnd = vi.fn();
    engine.speak('Sentence three.', { speed: 1, voiceId: null }, { onEnd: thirdEnd });
    engine.stop();
    env.spokenUtterances[2].onend?.();
    expect(thirdEnd).not.toHaveBeenCalled();
  });

  it('ignores interrupted/canceled errors and maps genuine errors clearly', () => {
    const env = createFakeSpeechEnv();
    const engine = new WebSpeechEngine({ synth: env.synth, UtteranceCtor: env.UtteranceCtor });
    const onError = vi.fn();

    engine.speak('Hello.', { speed: 1, voiceId: null }, { onError });
    env.spokenUtterances[0].onerror?.({ error: 'interrupted' });
    env.spokenUtterances[0].onerror?.({ error: 'canceled' });
    expect(onError).not.toHaveBeenCalled();

    env.spokenUtterances[0].onerror?.({ error: 'not-allowed' });
    expect(onError).toHaveBeenCalledWith(expect.stringContaining('blocked by the browser'));
  });

  it('supports pause and resume when speaking/paused', () => {
    const env = createFakeSpeechEnv();
    const engine = new WebSpeechEngine({ synth: env.synth, UtteranceCtor: env.UtteranceCtor });

    engine.speak('Testing pause.', { speed: 1, voiceId: null });
    engine.pause();
    expect(env.synth.pause).toHaveBeenCalledTimes(1);

    engine.resume();
    expect(env.synth.resume).toHaveBeenCalledTimes(1);
  });
});
