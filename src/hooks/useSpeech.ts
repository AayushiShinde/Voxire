import { useCallback, useEffect, useRef, useState } from 'react';
import { createDefaultSpeechEngine, type SpeechEngine } from '../services/speechService';
import type {
  PdfSentence,
  PlaybackSpeed,
  SpeechPlaybackStatus,
  SpeechState,
  VoiceOption,
} from '../types';

export interface UseSpeechOptions {
  sentences: PdfSentence[];
  currentPage?: number;
  onPageChange?: (pageNumber: number) => void;
  engine?: SpeechEngine;
}

function pickPreferredVoice(voices: VoiceOption[]): string | null {
  if (voices.length === 0) {
    return null;
  }
  const preferred =
    voices.find((v) => v.isDefault) ??
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ??
    voices[0];
  return preferred?.id ?? null;
}

export function useSpeech({
  sentences,
  currentPage = 0,
  onPageChange,
  engine: providedEngine,
}: UseSpeechOptions) {
  const engineRef = useRef<SpeechEngine>(providedEngine ?? createDefaultSpeechEngine());
  if (providedEngine) {
    engineRef.current = providedEngine;
  }

  const [status, setStatus] = useState<SpeechPlaybackStatus>('idle');
  const [speed, setSpeedState] = useState<PlaybackSpeed>(1);
  const [voices, setVoices] = useState<VoiceOption[]>(() => engineRef.current.getVoices());
  const [selectedVoiceId, setSelectedVoiceIdState] = useState<string | null>(() =>
    pickPreferredVoice(engineRef.current.getVoices()),
  );
  const [currentSentenceIndex, setCurrentSentenceIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const sentencesRef = useRef(sentences);
  sentencesRef.current = sentences;

  const currentPageRef = useRef(currentPage);
  currentPageRef.current = currentPage;

  const onPageChangeRef = useRef(onPageChange);
  onPageChangeRef.current = onPageChange;

  const statusRef = useRef(status);
  statusRef.current = status;

  const speedRef = useRef(speed);
  speedRef.current = speed;

  const voiceIdRef = useRef(selectedVoiceId);
  voiceIdRef.current = selectedVoiceId;

  const indexRef = useRef(currentSentenceIndex);
  indexRef.current = currentSentenceIndex;

  // Tracks if speed or voice changed while paused so resume re-speaks with new settings
  const pausedSettingsDirtyRef = useRef(false);

  // Load and subscribe to browser voices
  useEffect(() => {
    const engine = engineRef.current;

    const applyVoices = (nextVoices: VoiceOption[]) => {
      setVoices(nextVoices);
      setSelectedVoiceIdState((prev) => {
        if (prev && nextVoices.some((v) => v.id === prev)) {
          return prev;
        }
        const nextDefault = pickPreferredVoice(nextVoices);
        voiceIdRef.current = nextDefault;
        return nextDefault;
      });
    };

    applyVoices(engine.getVoices());
    const unsubscribe = engine.subscribeVoicesChanged(applyVoices);

    return () => {
      unsubscribe();
    };
  }, []);

  // Reset playback state when the document sentences change
  useEffect(() => {
    const engine = engineRef.current;
    engine.stop();
    pausedSettingsDirtyRef.current = false;
    statusRef.current = 'idle';
    indexRef.current = 0;
    setStatus('idle');
    setCurrentSentenceIndex(0);
    setError(null);
  }, [sentences]);

  // Stop speech when unmounting
  useEffect(() => {
    const engine = engineRef.current;
    return () => {
      engine.stop();
    };
  }, []);

  const speakAtIndex = useCallback(
    (
      targetIndex: number,
      overrideSpeed?: PlaybackSpeed,
      overrideVoiceId?: string | null,
    ) => {
      const list = sentencesRef.current;
      const engine = engineRef.current;

      if (!engine.isSupported()) {
        statusRef.current = 'error';
        setStatus('error');
        setError('Web Speech API is not supported in this browser.');
        return;
      }

      if (list.length === 0 || targetIndex < 0 || targetIndex >= list.length) {
        engine.stop();
        statusRef.current = 'idle';
        indexRef.current = 0;
        setStatus('idle');
        setCurrentSentenceIndex(0);
        return;
      }

      const sentence = list[targetIndex];
      const activeSpeed = overrideSpeed ?? speedRef.current;
      const activeVoiceId =
        overrideVoiceId !== undefined ? overrideVoiceId : voiceIdRef.current;

      pausedSettingsDirtyRef.current = false;
      indexRef.current = targetIndex;
      statusRef.current = 'playing';
      setCurrentSentenceIndex(targetIndex);
      setStatus('playing');
      setError(null);

      if (sentence.pageNumber !== currentPageRef.current) {
        onPageChangeRef.current?.(sentence.pageNumber);
      }

      engine.speak(
        sentence.text,
        { speed: activeSpeed, voiceId: activeVoiceId },
        {
          onEnd: () => {
            if (statusRef.current !== 'playing') {
              return;
            }
            const latestList = sentencesRef.current;
            const nextIndex = targetIndex + 1;
            if (nextIndex < latestList.length) {
              speakAtIndex(nextIndex);
            } else {
              pausedSettingsDirtyRef.current = false;
              statusRef.current = 'idle';
              indexRef.current = 0;
              setStatus('idle');
              setCurrentSentenceIndex(0);
            }
          },
          onError: (message) => {
            statusRef.current = 'error';
            setStatus('error');
            setError(message);
          },
        },
      );
    },
    [],
  );

  const play = useCallback(() => {
    if (sentencesRef.current.length === 0) {
      return;
    }
    if (statusRef.current === 'paused') {
      if (pausedSettingsDirtyRef.current) {
        speakAtIndex(indexRef.current);
      } else {
        engineRef.current.resume();
        statusRef.current = 'playing';
        setStatus('playing');
        setError(null);
      }
      return;
    }
    speakAtIndex(indexRef.current);
  }, [speakAtIndex]);

  const pause = useCallback(() => {
    if (statusRef.current !== 'playing') {
      return;
    }
    engineRef.current.pause();
    statusRef.current = 'paused';
    setStatus('paused');
  }, []);

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') {
      return;
    }
    if (pausedSettingsDirtyRef.current) {
      speakAtIndex(indexRef.current);
      return;
    }
    engineRef.current.resume();
    statusRef.current = 'playing';
    setStatus('playing');
    setError(null);
  }, [speakAtIndex]);

  const togglePlayPause = useCallback(() => {
    if (statusRef.current === 'playing') {
      pause();
    } else if (statusRef.current === 'paused') {
      resume();
    } else {
      play();
    }
  }, [pause, play, resume]);

  const stop = useCallback(() => {
    engineRef.current.stop();
    pausedSettingsDirtyRef.current = false;
    statusRef.current = 'stopped';
    indexRef.current = 0;
    setStatus('stopped');
    setCurrentSentenceIndex(0);
    setError(null);
  }, []);

  const previousSentence = useCallback(() => {
    const list = sentencesRef.current;
    if (list.length === 0) {
      return;
    }
    const prevIdx = Math.max(0, indexRef.current - 1);
    if (statusRef.current === 'playing') {
      speakAtIndex(prevIdx);
      return;
    }
    if (statusRef.current === 'paused') {
      pausedSettingsDirtyRef.current = true;
    }
    indexRef.current = prevIdx;
    setCurrentSentenceIndex(prevIdx);
    const targetPage = list[prevIdx].pageNumber;
    if (targetPage !== currentPageRef.current) {
      onPageChangeRef.current?.(targetPage);
    }
  }, [speakAtIndex]);

  const nextSentence = useCallback(() => {
    const list = sentencesRef.current;
    if (list.length === 0) {
      return;
    }
    const nextIdx = Math.min(list.length - 1, indexRef.current + 1);
    if (statusRef.current === 'playing') {
      speakAtIndex(nextIdx);
      return;
    }
    if (statusRef.current === 'paused') {
      pausedSettingsDirtyRef.current = true;
    }
    indexRef.current = nextIdx;
    setCurrentSentenceIndex(nextIdx);
    const targetPage = list[nextIdx].pageNumber;
    if (targetPage !== currentPageRef.current) {
      onPageChangeRef.current?.(targetPage);
    }
  }, [speakAtIndex]);

  const jumpToSentence = useCallback(
    (targetIndex: number, autoPlay = false) => {
      const list = sentencesRef.current;
      if (list.length === 0) {
        return;
      }
      const clamped = Math.max(0, Math.min(list.length - 1, targetIndex));
      if (autoPlay || statusRef.current === 'playing') {
        speakAtIndex(clamped);
        return;
      }
      if (statusRef.current === 'paused') {
        pausedSettingsDirtyRef.current = true;
      }
      indexRef.current = clamped;
      setCurrentSentenceIndex(clamped);
      const targetPage = list[clamped].pageNumber;
      if (targetPage !== currentPageRef.current) {
        onPageChangeRef.current?.(targetPage);
      }
    },
    [speakAtIndex],
  );

  const syncToPage = useCallback((pageNumber: number) => {
    if (statusRef.current === 'playing' || statusRef.current === 'paused') {
      return;
    }
    const firstOnPage = sentencesRef.current.find((s) => s.pageNumber === pageNumber);
    if (firstOnPage) {
      indexRef.current = firstOnPage.globalIndex;
      setCurrentSentenceIndex(firstOnPage.globalIndex);
    }
  }, []);

  const setSpeed = useCallback(
    (nextSpeed: PlaybackSpeed) => {
      speedRef.current = nextSpeed;
      setSpeedState(nextSpeed);

      if (statusRef.current === 'playing') {
        speakAtIndex(indexRef.current, nextSpeed, voiceIdRef.current);
      } else if (statusRef.current === 'paused') {
        pausedSettingsDirtyRef.current = true;
      }
    },
    [speakAtIndex],
  );

  const setSelectedVoiceId = useCallback(
    (nextVoiceId: string) => {
      voiceIdRef.current = nextVoiceId;
      setSelectedVoiceIdState(nextVoiceId);

      if (statusRef.current === 'playing') {
        speakAtIndex(indexRef.current, speedRef.current, nextVoiceId);
      } else if (statusRef.current === 'paused') {
        pausedSettingsDirtyRef.current = true;
      }
    },
    [speakAtIndex],
  );

  const state: SpeechState = {
    status,
    speed,
    selectedVoiceId,
    voices,
    currentSentenceIndex,
    totalSentences: sentences.length,
    error,
    isSupported: engineRef.current.isSupported(),
  };

  return {
    state,
    play,
    pause,
    resume,
    togglePlayPause,
    stop,
    previousSentence,
    nextSentence,
    jumpToSentence,
    syncToPage,
    setSpeed,
    setSelectedVoiceId,
  };
}
