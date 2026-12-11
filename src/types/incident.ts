import type { SupportedLocale } from './i18n';
import type { PriorityAssessment } from './priority';

export type IncidentCategory =
  | 'medical'
  | 'fire'
  | 'flood'
  | 'collapse'
  | 'trapped'
  | 'utility'
  | 'supply'
  | 'other';

export type SyncStatus = 'pending' | 'syncing' | 'sent' | 'failed';

export type LocationStatus = 'gps_verified' | 'manual_entry' | 'unavailable';

export interface Coordinates {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
  capturedAt: string;
  source: 'gps' | 'manual';
}

export interface IncidentReport {
  uuid: string;
  sosId: string | null;
  isSos: boolean;
  category: IncidentCategory;
  title: string;
  description: string;
  affectedPeople: number | null;
  lifeThreatening: boolean;
  coordinates: Coordinates | null;
  locationStatus: LocationStatus;
  locationNote: string;
  reporterId: string;
  reporterLocale: SupportedLocale;
  createdAt: string;
  updatedAt: string;
  cancelledAt: string | null;
  cancellationReason: string | null;
  syncStatus: SyncStatus;
  syncAttempts: number;
  lastSyncAttemptAt: string | null;
  nextRetryAt: string | null;
  lastSyncError: string | null;
  serverAcknowledgedAt: string | null;
  priority: PriorityAssessment;
}

export interface CreateIncidentInput {
  uuid?: string;
  isSos?: boolean;
  category: IncidentCategory;
  title: string;
  description: string;
  affectedPeople: number | null;
  lifeThreatening: boolean;
  coordinates: Coordinates | null;
  locationNote?: string;
  reporterId: string;
  reporterLocale: SupportedLocale;
  createdAt?: string;
}
