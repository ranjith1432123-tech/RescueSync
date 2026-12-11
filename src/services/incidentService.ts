import {
  appendActivityEvent,
  insertReportWithEvent,
  type ResqDatabase,
} from '../db/resqDb';
import type {
  CreateIncidentInput,
  IncidentCategory,
  IncidentReport,
  LocationStatus,
} from '../types/incident';
import type { PriorityLevel } from '../types/priority';
import type { ActivityEvent } from '../types/timeline';
import { generateSosId, generateUuid } from '../utils/id';
import { validateCoordinates } from './geolocation';
import {
  buildCoordinatorPriorityOverride,
  evaluatePriority,
} from './priorityEngine';

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class SosCancellationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SosCancellationError';
  }
}

const ALLOWED_CATEGORIES: ReadonlySet<IncidentCategory> = new Set([
  'medical',
  'fire',
  'flood',
  'collapse',
  'trapped',
  'utility',
  'supply',
  'other',
]);

export function validateCreateIncidentInput(input: CreateIncidentInput): void {
  if (!ALLOWED_CATEGORIES.has(input.category)) {
    throw new ValidationError(`Invalid incident category: ${String(input.category)}`);
  }

  const title = input.title.trim();
  if (!input.isSos && title.length < 3) {
    throw new ValidationError('Incident title must be at least 3 characters.');
  }

  const description = input.description.trim();
  if (!input.isSos && description.length < 10) {
    throw new ValidationError('Incident description must be at least 10 characters.');
  }

  if (input.affectedPeople !== null) {
    if (!Number.isInteger(input.affectedPeople) || input.affectedPeople < 1 || input.affectedPeople > 100000) {
      throw new ValidationError('Affected people count must be a whole number between 1 and 100,000, or left unknown.');
    }
  }

  if (input.coordinates !== null) {
    if (!validateCoordinates(input.coordinates.lat, input.coordinates.lng)) {
      throw new ValidationError('Coordinates out of valid latitude/longitude range.');
    }
  }

  if (!input.reporterId.trim()) {
    throw new ValidationError('Reporter ID is required.');
  }
}

function resolveLocationStatus(input: CreateIncidentInput): LocationStatus {
  if (!input.coordinates) {
    return 'unavailable';
  }
  return input.coordinates.source === 'gps' ? 'gps_verified' : 'manual_entry';
}

export async function createIncidentReport(
  db: ResqDatabase,
  input: CreateIncidentInput,
  now: Date = new Date(),
): Promise<IncidentReport> {
  validateCreateIncidentInput(input);

  const uuid = input.uuid ?? generateUuid();
  const isSos = Boolean(input.isSos);
  const sosId = isSos ? generateSosId(now) : null;
  const createdAt = input.createdAt ?? now.toISOString();
  const cleanTitle = input.title.trim() || (isSos ? `Emergency SOS (${input.category})` : 'Incident Report');
  const cleanDescription =
    input.description.trim() ||
    (isSos ? 'One-tap Emergency SOS triggered without extended details.' : '');

  const priority = evaluatePriority({
    category: input.category,
    isSos,
    lifeThreatening: input.lifeThreatening,
    affectedPeople: input.affectedPeople,
    coordinates: input.coordinates,
    description: cleanDescription,
    createdAt,
    now,
  });

  const report: IncidentReport = {
    uuid,
    sosId,
    isSos,
    category: input.category,
    title: cleanTitle,
    description: cleanDescription,
    affectedPeople: input.affectedPeople,
    lifeThreatening: input.lifeThreatening,
    coordinates: input.coordinates,
    locationStatus: resolveLocationStatus(input),
    locationNote: (input.locationNote ?? '').trim(),
    reporterId: input.reporterId.trim(),
    reporterLocale: input.reporterLocale,
    createdAt,
    updatedAt: createdAt,
    cancelledAt: null,
    cancellationReason: null,
    syncStatus: 'pending',
    syncAttempts: 0,
    lastSyncAttemptAt: null,
    nextRetryAt: null,
    lastSyncError: null,
    serverAcknowledgedAt: null,
    priority,
  };

  const initialEvent: ActivityEvent = {
    id: generateUuid(),
    incidentUuid: uuid,
    eventType: isSos ? 'SOS_GENERATED' : 'REPORT_CREATED',
    actorId: report.reporterId,
    actorRole: 'citizen',
    timestamp: createdAt,
    summary: isSos
      ? `Emergency SOS ${sosId} generated and stored offline (${priority.level} priority)`
      : `Incident report created offline (${priority.level} priority)`,
    metadata: {
      sosId,
      category: report.category,
      priorityLevel: priority.level,
      priorityScore: priority.score,
      locationStatus: report.locationStatus,
    },
  };

  return insertReportWithEvent(db, report, initialEvent);
}

/**
 * Cancels an SOS report ONLY before transmission begins or completes.
 * Preserves the record and writes an immutable audit event to the timeline.
 */
export async function cancelSosBeforeTransmission(
  db: ResqDatabase,
  uuid: string,
  actorId: string,
  reason: string,
  now: Date = new Date(),
): Promise<IncidentReport> {
  const cleanActor = actorId.trim();
  const cleanReason = reason.trim();

  if (!cleanActor) {
    throw new ValidationError('Actor ID is required to cancel an SOS.');
  }
  if (cleanReason.length < 3) {
    throw new ValidationError('Cancellation reason must be at least 3 characters.');
  }

  return db.transaction('rw', db.reports, db.activityEvents, async () => {
    const report = await db.reports.get(uuid);
    if (!report) {
      throw new SosCancellationError(`Report ${uuid} not found.`);
    }
    if (!report.isSos) {
      throw new SosCancellationError('Only Emergency SOS alerts support SOS pre-transmission cancellation.');
    }
    if (report.cancelledAt !== null) {
      throw new SosCancellationError('This SOS alert has already been cancelled.');
    }
    if (report.syncStatus === 'syncing' || report.syncStatus === 'sent') {
      throw new SosCancellationError(
        `Cannot cancel SOS ${report.sosId ?? uuid}: transmission state is "${report.syncStatus}".`,
      );
    }

    const cancelledAt = now.toISOString();
    await db.reports.update(uuid, {
      cancelledAt,
      cancellationReason: cleanReason,
      updatedAt: cancelledAt,
    });

    await appendActivityEvent(db, {
      id: generateUuid(),
      incidentUuid: uuid,
      eventType: 'SOS_CANCELLED',
      actorId: cleanActor,
      actorRole: 'citizen',
      timestamp: cancelledAt,
      summary: `SOS ${report.sosId ?? uuid} cancelled prior to transmission: ${cleanReason}`,
      metadata: {
        previousSyncStatus: report.syncStatus,
        sosId: report.sosId,
      },
    });

    const updated = await db.reports.get(uuid);
    if (!updated) {
      throw new SosCancellationError('Unexpected error reading updated SOS record.');
    }
    return updated;
  });
}

/**
 * Allows an authorized coordinator to override computed priority with an immutable audit event.
 */
export async function overrideIncidentPriority(
  db: ResqDatabase,
  uuid: string,
  newLevel: PriorityLevel,
  actorId: string,
  reason: string,
  now: Date = new Date(),
): Promise<IncidentReport> {
  return db.transaction('rw', db.reports, db.activityEvents, async () => {
    const report = await db.reports.get(uuid);
    if (!report) {
      throw new Error(`Incident ${uuid} not found.`);
    }

    const updatedPriority = buildCoordinatorPriorityOverride(
      report.priority,
      newLevel,
      actorId,
      reason,
      now,
    );

    const updatedAt = now.toISOString();
    await db.reports.update(uuid, {
      priority: updatedPriority,
      updatedAt,
    });

    await appendActivityEvent(db, {
      id: generateUuid(),
      incidentUuid: uuid,
      eventType: 'PRIORITY_OVERRIDDEN',
      actorId: actorId.trim(),
      actorRole: 'coordinator',
      timestamp: updatedAt,
      summary: `Priority overridden from ${report.priority.level} to ${newLevel}: ${reason.trim()}`,
      metadata: {
        previousLevel: report.priority.level,
        newLevel,
        computedLevel: report.priority.computedLevel,
      },
    });

    const updated = await db.reports.get(uuid);
    if (!updated) {
      throw new Error('Unexpected error reading updated report.');
    }
    return updated;
  });
}

/**
 * Returns or initializes a persistent local device/reporter actor identifier.
 */
export async function getOrCreateDeviceActorId(db: ResqDatabase): Promise<string> {
  const existing = await db.syncMeta.get('deviceActorId');
  if (existing) {
    return existing.value;
  }
  const actorId = `DEV-${generateUuid().slice(0, 8).toUpperCase()}`;
  await db.syncMeta.put({
    key: 'deviceActorId',
    value: actorId,
    updatedAt: new Date().toISOString(),
  });
  return actorId;
}
