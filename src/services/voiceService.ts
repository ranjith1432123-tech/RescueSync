import type { ResqDatabase } from '../db/resqDb';
import type { SupportedLocale } from '../types/i18n';
import type { VoiceRecordingRecord } from '../types/voice';
import { generateUuid } from '../utils/id';

export const LOCALE_TO_SPEECH_LANG: Record<SupportedLocale, string> = {
  en: 'en-IN',
  kn: 'kn-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  ml: 'ml-IN',
};

export function getSpeechLangTag(locale: SupportedLocale): string {
  return LOCALE_TO_SPEECH_LANG[locale];
}

export interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}

export interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionErrorEventLike {
  readonly error: string;
  readonly message?: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isVoiceRecordingSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

export async function saveVoiceRecordingLocally(
  db: ResqDatabase,
  params: {
    incidentUuid: string | null;
    locale: SupportedLocale;
    transcript: string;
    audioBlob: Blob;
    durationMs: number;
    now?: Date;
  },
): Promise<VoiceRecordingRecord> {
  const now = params.now ?? new Date();
  const record: VoiceRecordingRecord = {
    id: generateUuid(),
    incidentUuid: params.incidentUuid,
    locale: params.locale,
    speechLangTag: getSpeechLangTag(params.locale),
    transcript: params.transcript.trim(),
    mimeType: params.audioBlob.type || 'audio/webm',
    durationMs: Math.max(0, Math.round(params.durationMs)),
    audioBlob: params.audioBlob,
    createdAt: now.toISOString(),
    uploadStatus: 'local_only',
  };

  await db.voiceRecordings.add(record);
  return record;
}

export async function linkVoiceRecordingsToIncident(
  db: ResqDatabase,
  recordingIds: string[],
  incidentUuid: string,
): Promise<void> {
  if (recordingIds.length === 0) return;
  await db.transaction('rw', db.voiceRecordings, async () => {
    for (const id of recordingIds) {
      await db.voiceRecordings.update(id, { incidentUuid });
    }
  });
}
