import { afterEach, describe, expect, it } from 'vitest';
import { ResqDatabase } from '../db/resqDb';
import {
  cancelSosBeforeTransmission,
  createIncidentReport,
  overrideIncidentPriority,
  SosCancellationError,
} from '../services/incidentService';

const openDbs: ResqDatabase[] = [];

function makeTestDb(): ResqDatabase {
  const db = new ResqDatabase(`test_sos_${Math.random().toString(36).slice(2)}`);
  openDbs.push(db);
  return db;
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const db = openDbs.pop();
    if (db) {
      await db.delete();
    }
  }
});

describe('Emergency SOS Cancellation & Audit Timeline', () => {
  it('allows cancelling an SOS while pending and records audit event', async () => {
    const db = makeTestDb();
    const sos = await createIncidentReport(db, {
      isSos: true,
      category: 'fire',
      title: 'SOS: Fire / Explosion',
      description: 'Kitchen gas leak alarm',
      affectedPeople: 2,
      lifeThreatening: true,
      coordinates: null,
      reporterId: 'DEV-USER1',
      reporterLocale: 'ml',
    });

    expect(sos.sosId).toMatch(/^SOS-\d{8}-[A-Z0-9]{6}$/);

    const cancelled = await cancelSosBeforeTransmission(
      db,
      sos.uuid,
      'DEV-USER1',
      'Gas valve shut off safely',
    );

    expect(cancelled.cancelledAt).toBeTruthy();
    expect(cancelled.cancellationReason).toBe('Gas valve shut off safely');

    const events = await db.activityEvents
      .where('incidentUuid')
      .equals(sos.uuid)
      .sortBy('timestamp');
    expect(events.map((e) => e.eventType)).toEqual([
      'SOS_GENERATED',
      'SOS_CANCELLED',
    ]);
  });

  it('blocks SOS cancellation once syncing or sent', async () => {
    const db = makeTestDb();
    const sos = await createIncidentReport(db, {
      isSos: true,
      category: 'trapped',
      title: 'SOS: Trapped Persons',
      description: 'Elevator stuck during quake',
      affectedPeople: 3,
      lifeThreatening: true,
      coordinates: null,
      reporterId: 'DEV-USER2',
      reporterLocale: 'te',
    });

    await db.reports.update(sos.uuid, { syncStatus: 'syncing' });
    await expect(
      cancelSosBeforeTransmission(db, sos.uuid, 'DEV-USER2', 'Too late'),
    ).rejects.toBeInstanceOf(SosCancellationError);

    await db.reports.update(sos.uuid, { syncStatus: 'sent' });
    await expect(
      cancelSosBeforeTransmission(db, sos.uuid, 'DEV-USER2', 'Already sent'),
    ).rejects.toBeInstanceOf(SosCancellationError);
  });

  it('records coordinator priority override in append-only activity timeline', async () => {
    const db = makeTestDb();
    const report = await createIncidentReport(db, {
      category: 'utility',
      title: 'Bridge railing damaged',
      description: 'Pedestrian railing broken along north bridge.',
      affectedPeople: 1,
      lifeThreatening: false,
      coordinates: null,
      reporterId: 'DEV-USER3',
      reporterLocale: 'en',
    });

    const updated = await overrideIncidentPriority(
      db,
      report.uuid,
      'HIGH',
      'COORD-7',
      'School bus route crosses this bridge in 15 mins',
    );

    expect(updated.priority.level).toBe('HIGH');
    const events = await db.activityEvents
      .where('incidentUuid')
      .equals(report.uuid)
      .sortBy('timestamp');
    expect(events.map((e) => e.eventType)).toEqual([
      'REPORT_CREATED',
      'PRIORITY_OVERRIDDEN',
    ]);
    expect(events[1]?.actorId).toBe('COORD-7');
  });
});
