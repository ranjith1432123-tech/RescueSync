import Dexie, { type Table } from 'dexie';
import type {
  ControlRoomDirective,
  MapMarker,
  RescueTeam,
} from '../types/controlRoom';
import type { HamMessage } from '../types/hamRadio';
import type { IncidentReport } from '../types/incident';
import type { RelayPacket } from '../types/relay';
import type { ActivityEvent } from '../types/timeline';
import type { VoiceRecordingRecord } from '../types/voice';

export interface SyncMetaRecord {
  key: string;
  value: string;
  updatedAt: string;
}

export class DuplicateReportError extends Error {
  readonly uuid: string;

  constructor(uuid: string) {
    super(`Duplicate report rejected: UUID ${uuid} already exists in local storage.`);
    this.name = 'DuplicateReportError';
    this.uuid = uuid;
  }
}

export class UnsynchronizedDeletionError extends Error {
  readonly uuid: string;

  constructor(uuid: string, syncStatus: string) {
    super(
      `Refused to delete unsynchronized report ${uuid} (current status: ${syncStatus}).`,
    );
    this.name = 'UnsynchronizedDeletionError';
    this.uuid = uuid;
  }
}

export class ResqDatabase extends Dexie {
  reports!: Table<IncidentReport, string>;
  activityEvents!: Table<ActivityEvent, string>;
  syncMeta!: Table<SyncMetaRecord, string>;
  relayPackets!: Table<RelayPacket, string>;
  voiceRecordings!: Table<VoiceRecordingRecord, string>;
  hamMessages!: Table<HamMessage, string>;
  rescueTeams!: Table<RescueTeam, string>;
  controlDirectives!: Table<ControlRoomDirective, string>;
  mapMarkers!: Table<MapMarker, string>;

  constructor(dbName: string = 'resq_sync_db') {
    super(dbName);
    this.version(1).stores({
      reports: '&uuid, sosId, syncStatus, createdAt, isSos, category, nextRetryAt',
      activityEvents: '&id, incidentUuid, eventType, timestamp',
      syncMeta: '&key',
    });
    this.version(2).stores({
      reports: '&uuid, sosId, syncStatus, createdAt, isSos, category, nextRetryAt',
      activityEvents: '&id, incidentUuid, eventType, timestamp',
      syncMeta: '&key',
      relayPackets: '&messageId, incidentUuid, status, currentNodeId, createdAt, expiresAt',
      voiceRecordings: '&id, incidentUuid, createdAt, uploadStatus',
    });
    this.version(3).stores({
      reports: '&uuid, sosId, syncStatus, createdAt, isSos, category, nextRetryAt',
      activityEvents: '&id, incidentUuid, eventType, timestamp',
      syncMeta: '&key',
      relayPackets: '&messageId, incidentUuid, status, currentNodeId, createdAt, expiresAt',
      voiceRecordings: '&id, incidentUuid, createdAt, uploadStatus',
      hamMessages: '&id, direction, band, priority, linkedIncidentUuid, createdAt',
      rescueTeams: '&id, callsign, specialty, status, assignedIncidentUuid, updatedAt',
      controlDirectives: '&id, severity, createdAt',
      mapMarkers: '&id, kind, createdAt',
    });
  }
}

export const defaultResqDb = new ResqDatabase();

/**
 * Inserts a new report and its initial activity event atomically.
 * Rejects duplicate UUIDs so offline/relay retries never create duplicate records.
 */
export async function insertReportWithEvent(
  db: ResqDatabase,
  report: IncidentReport,
  initialEvent: ActivityEvent,
): Promise<IncidentReport> {
  return db.transaction('rw', db.reports, db.activityEvents, async () => {
    const existing = await db.reports.get(report.uuid);
    if (existing) {
      throw new DuplicateReportError(report.uuid);
    }
    await db.reports.add(report);
    await db.activityEvents.add(initialEvent);
    return report;
  });
}

/**
 * Appends an immutable activity event to the timeline table.
 */
export async function appendActivityEvent(
  db: ResqDatabase,
  event: ActivityEvent,
): Promise<ActivityEvent> {
  const existing = await db.activityEvents.get(event.id);
  if (existing) {
    return existing;
  }
  await db.activityEvents.add(event);
  return event;
}

/**
 * Enforces the safety invariant: unsynchronized reports can never be deleted.
 */
export async function deleteReportSafely(
  db: ResqDatabase,
  uuid: string,
): Promise<void> {
  const existing = await db.reports.get(uuid);
  if (!existing) {
    return;
  }
  if (existing.syncStatus !== 'sent') {
    throw new UnsynchronizedDeletionError(uuid, existing.syncStatus);
  }
  await db.reports.delete(uuid);
}
