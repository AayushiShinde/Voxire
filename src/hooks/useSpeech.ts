import { useState } from 'react';
import { isWebSpeechSupported } from '../services/speechService';
import type { PlaybackSpeed, SpeechState } from '../types';

/**
 * Milestone 1 speech hook scaffold.
 * Holds user preferences (speed, voice selection) and exposes readiness status.
 * Playback execution will be wired in Milestones 3 & 4.
 */
export function useSpeech(totalSentences = 0) {
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string | null>(null);

  const state: SpeechState = {
    status: 'idle',
    speed,
    selectedVoiceId,
    voices: [],
    currentSentenceIndex: 0,
    totalSentences,
    error: null,
    isSupported: isWebSpeechSupported(),
  };

  return {
    state,
    setSpeed,
    setSelectedVoiceId,
  };
}

