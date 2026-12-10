export type PlaybackSpeed = 0.75 | 1 | 1.25 | 1.5 | 2;

export const PLAYBACK_SPEEDS: readonly PlaybackSpeed[] = [0.75, 1, 1.25, 1.5, 2] as const;

export type PdfValidationErrorCode =
  | 'NO_FILE'
  | 'EMPTY_FILE'
  | 'INVALID_TYPE'
  | 'INVALID_SIGNATURE'
  | 'READ_ERROR';

export interface PdfValidationError {
  code: PdfValidationErrorCode;
  message: string;
}

export interface UploadedPdfDocument {
  id: string;
  file: File;
  name: string;
  sizeBytes: number;
  formattedSize: string;
  lastModified: number;
  mimeType: string;
  uploadedAt: number;
}

export interface PdfSentence {
  id: string;
  pageNumber: number;
  indexInPage: number;
  globalIndex: number;
  text: string;
}

export interface PdfPageContent {
  pageNumber: number;
  rawText: string;
  sentences: PdfSentence[];
  hasSelectableText: boolean;
}

export interface PdfDocumentState {
  uploaded: UploadedPdfDocument | null;
  totalPages: number;
  currentPage: number;
  zoom: number;
  isProcessing: boolean;
  needsOcr: boolean;
  error: string | null;
  pages: PdfPageContent[];
}

export type SpeechPlaybackStatus = 'idle' | 'playing' | 'paused' | 'stopped' | 'error';

export interface VoiceOption {
  id: string;
  name: string;
  lang: string;
  isLocal: boolean;
  isDefault: boolean;
  provider: 'web-speech' | 'neural';
}

export interface SpeechEngineCapabilities {
  supportsPauseResume: boolean;
  supportsWordBoundary: boolean;
  supportsRateChange: boolean;
  providerName: string;
}

export interface SpeechState {
  status: SpeechPlaybackStatus;
  speed: PlaybackSpeed;
  selectedVoiceId: string | null;
  voices: VoiceOption[];
  currentSentenceIndex: number;
  totalSentences: number;
  error: string | null;
  isSupported: boolean;
}

