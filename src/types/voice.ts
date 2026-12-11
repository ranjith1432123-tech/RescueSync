import type { SupportedLocale } from './i18n';

export type VoiceUploadStatus = 'local_only' | 'uploading' | 'uploaded' | 'failed';

export interface VoiceRecordingRecord {
  id: string;
  incidentUuid: string | null;
  locale: SupportedLocale;
  speechLangTag: string;
  transcript: string;
  mimeType: string;
  durationMs: number;
  audioBlob: Blob;
  createdAt: string;
  uploadStatus: VoiceUploadStatus;
}
