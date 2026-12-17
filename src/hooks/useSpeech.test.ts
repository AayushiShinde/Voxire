import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { SpeechCallbacks, SpeechEngine } from '../services/speechService';
import type { PdfSentence, PlaybackSpeed, VoiceOption } from '../types';
import { useSpeech } from './useSpeech';

function createStubEngine() {
  let latestCallbacks: SpeechCallbacks | undefined;
  let lastSpeakCall: { text: string; speed: PlaybackSpeed; voiceId: string | null } | null = null;
  let voicesListener: ((voices: VoiceOption[]) => void) | null = null;
  let currentVoices: VoiceOption[] = [
    {
      id: 'v1',
      name: 'Voice One',
      lang: 'en-US',
      isLocal: true,
      isDefault: true,
      provider: 'web-speech',
    },
    {
      id: 'v2',
      name: 'Voice Two',
      lang: 'en-GB',
      isLocal: true,
      isDefault: false,
      provider: 'web-speech',
    },
  ];

  const engine: SpeechEngine = {
    capabilities: {
      supportsPauseResume: true,
      supportsWordBoundary: false,
      supportsRateChange: true,
      providerName: 'Mock Engine',
    },
    isSupported: () => true,
    getVoices: () => currentVoices,
    subscribeVoicesChanged: (listener) => {
      voicesListener = listener;
      return () => {
        voicesListener = null;
      };
    },
    speak: vi.fn((text, options, callbacks) => {
      lastSpeakCall = { text, speed: options.speed, voiceId: options.voiceId };
      latestCallbacks = callbacks;
    }),
    pause: vi.fn(),
    resume: vi.fn(),
    stop: vi.fn(),
  };

  return {
    engine,
    getLastSpeak: () => lastSpeakCall,
    triggerEnd: () => latestCallbacks?.onEnd?.(),
    triggerVoicesChanged: (nextVoices: VoiceOption[]) => {
      currentVoices = nextVoices;
      voicesListener?.(nextVoices);
    },
  };
}

const SAMPLE_SENTENCES: PdfSentence[] = [
  { id: 'p1-s0', pageNumber: 1, paragraphIndex: 0, indexInPage: 0, globalIndex: 0, text: 'Page one first.' },
  { id: 'p1-s1', pageNumber: 1, paragraphIndex: 0, indexInPage: 1, globalIndex: 1, text: 'Page one second.' },
  { id: 'p2-s0', pageNumber: 2, paragraphIndex: 0, indexInPage: 0, globalIndex: 2, text: 'Page two first.' },
];

describe('useSpeech', () => {
  it('advances sentence-by-sentence, triggers page transition, and resets after final sentence', () => {
    const stub = createStubEngine();
    const onPageChange = vi.fn();

    const { result } = renderHook(() =>
      useSpeech({
        sentences: SAMPLE_SENTENCES,
        currentPage: 1,
        onPageChange,
        engine: stub.engine,
      }),
    );

    act(() => result.current.play());
    expect(result.current.state.status).toBe('playing');
    expect(result.current.state.currentSentenceIndex).toBe(0);
    expect(stub.getLastSpeak()?.text).toBe('Page one first.');

    // Finish sentence 0 -> advances to sentence 1 (still page 1)
    act(() => stub.triggerEnd());
    expect(result.current.state.currentSentenceIndex).toBe(1);
    expect(onPageChange).not.toHaveBeenCalled();

    // Finish sentence 1 -> transitions to page 2 sentence 2
    act(() => stub.triggerEnd());
    expect(result.current.state.currentSentenceIndex).toBe(2);
    expect(onPageChange).toHaveBeenCalledWith(2);

    // Finish final sentence -> returns to idle at index 0
    act(() => stub.triggerEnd());
    expect(result.current.state.status).toBe('idle');
    expect(result.current.state.currentSentenceIndex).toBe(0);
  });

  it('re-speaks active sentence when speed or voice changes mid-playback', () => {
    const stub = createStubEngine();

    const { result } = renderHook(() =>
      useSpeech({
        sentences: SAMPLE_SENTENCES,
        currentPage: 1,
        engine: stub.engine,
      }),
    );

    act(() => result.current.play());
    expect(stub.getLastSpeak()).toEqual({ text: 'Page one first.', speed: 1, voiceId: 'v1' });

    act(() => result.current.setSpeed(1.5));
    expect(stub.getLastSpeak()).toEqual({ text: 'Page one first.', speed: 1.5, voiceId: 'v1' });

    act(() => result.current.setSelectedVoiceId('v2'));
    expect(stub.getLastSpeak()).toEqual({ text: 'Page one first.', speed: 1.5, voiceId: 'v2' });
  });

  it('applies speed/voice changes made while paused upon resume', () => {
    const stub = createStubEngine();

    const { result } = renderHook(() =>
      useSpeech({
        sentences: SAMPLE_SENTENCES,
        currentPage: 1,
        engine: stub.engine,
      }),
    );

    act(() => result.current.play());
    act(() => result.current.pause());
    expect(result.current.state.status).toBe('paused');

    act(() => result.current.setSpeed(2));
    act(() => result.current.resume());

    expect(result.current.state.status).toBe('playing');
    expect(stub.getLastSpeak()).toEqual({ text: 'Page one first.', speed: 2, voiceId: 'v1' });
  });

  it('supports nextSentence, previousSentence, jumpToSentence, and stop', () => {
    const stub = createStubEngine();
    const onPageChange = vi.fn();

    const { result } = renderHook(() =>
      useSpeech({
        sentences: SAMPLE_SENTENCES,
        currentPage: 1,
        onPageChange,
        engine: stub.engine,
      }),
    );

    act(() => result.current.nextSentence());
    expect(result.current.state.currentSentenceIndex).toBe(1);

    act(() => result.current.jumpToSentence(2, true));
    expect(result.current.state.status).toBe('playing');
    expect(result.current.state.currentSentenceIndex).toBe(2);
    expect(onPageChange).toHaveBeenCalledWith(2);

    act(() => result.current.previousSentence());
    expect(result.current.state.currentSentenceIndex).toBe(1);
    expect(stub.getLastSpeak()?.text).toBe('Page one second.');

    act(() => result.current.stop());
    expect(result.current.state.status).toBe('stopped');
    expect(result.current.state.currentSentenceIndex).toBe(0);
  });

  it('updates voices when voiceschanged fires', () => {
    const stub = createStubEngine();

    const { result } = renderHook(() =>
      useSpeech({
        sentences: SAMPLE_SENTENCES,
        currentPage: 1,
        engine: stub.engine,
      }),
    );

    expect(result.current.state.voices).toHaveLength(2);

    act(() => {
      stub.triggerVoicesChanged([
        {
          id: 'v3',
          name: 'New Voice',
          lang: 'en-AU',
          isLocal: false,
          isDefault: true,
          provider: 'web-speech',
        },
      ]);
    });

    expect(result.current.state.voices).toHaveLength(1);
    expect(result.current.state.selectedVoiceId).toBe('v3');
  });
});

