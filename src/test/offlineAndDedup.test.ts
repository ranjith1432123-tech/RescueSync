import { afterEach, describe, expect, it } from 'vitest';
import {
  deleteReportSafely,
  DuplicateReportError,
  ResqDatabase,
  UnsynchronizedDeletionError,
} from '../db/resqDb';
import { createIncidentReport, ValidationError } from '../services/incidentService';

const openDbs: ResqDatabase[] = [];

function makeTestDb(): ResqDatabase {
  const db = new ResqDatabase(`test_db_${Math.random().toString(36).slice(2)}`);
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

describe('Offline IndexedDB Storage & Duplicate Prevention', () => {
  it('stores an incident report locally with initial append-only timeline event', async () => {
    const db = makeTestDb();
    const created = await createIncidentReport(db, {
      category: 'flood',
      title: 'Water rising near Ward 3 school',
      description: 'Knee-deep water blocking main entrance with elders inside.',
      affectedPeople: 6,
      lifeThreatening: false,
      coordinates: {
        lat: 12.9716,
        lng: 77.5946,
        accuracyMeters: 18,
        capturedAt: '2026-12-11T07:00:00.000Z',
        source: 'gps',
      },
      reporterId: 'DEV-TEST1',
      reporterLocale: 'en',
    });

    const stored = await db.reports.get(created.uuid);
    expect(stored).toBeDefined();
    expect(stored?.syncStatus).toBe('pending');
    expect(stored?.locationStatus).toBe('gps_verified');

    const events = await db.activityEvents
      .where('incidentUuid')
      .equals(created.uuid)
      .toArray();
    expect(events).toHaveLength(1);
    expect(events[0]?.eventType).toBe('REPORT_CREATED');
  });

  it('rejects duplicate reports sharing the same UUID', async () => {
    const db = makeTestDb();
    const fixedUuid = '11111111-1111-4111-8111-111111111111';

    await createIncidentReport(db, {
      uuid: fixedUuid,
      category: 'medical',
      title: 'Injury at bus stand',
      description: 'Person with severe leg injury needs ambulance.',
      affectedPeople: 1,
      lifeThreatening: true,
      coordinates: null,
      reporterId: 'DEV-TEST1',
      reporterLocale: 'en',
    });

    await expect(
      createIncidentReport(db, {
        uuid: fixedUuid,
        category: 'medical',
        title: 'Duplicate submission',
        description: 'Retried submission with identical UUID.',
        affectedPeople: 1,
        lifeThreatening: true,
        coordinates: null,
        reporterId: 'DEV-TEST1',
        reporterLocale: 'en',
      }),
    ).rejects.toBeInstanceOf(DuplicateReportError);

    expect(await db.reports.count()).toBe(1);
  });

  it('never deletes unsynchronized reports (pending, syncing, failed)', async () => {
    const db = makeTestDb();
    const report = await createIncidentReport(db, {
      category: 'utility',
      title: 'Fallen power line',
      description: 'Live wires sparking across Main Street junction.',
      affectedPeople: null,
      lifeThreatening: true,
      coordinates: null,
      reporterId: 'DEV-TEST2',
      reporterLocale: 'kn',
    });

    await expect(deleteReportSafely(db, report.uuid)).rejects.toBeInstanceOf(
      UnsynchronizedDeletionError,
    );

    await db.reports.update(report.uuid, { syncStatus: 'failed' });
    await expect(deleteReportSafely(db, report.uuid)).rejects.toBeInstanceOf(
      UnsynchronizedDeletionError,
    );

    await db.reports.update(report.uuid, { syncStatus: 'syncing' });
    await expect(deleteReportSafely(db, report.uuid)).rejects.toBeInstanceOf(
      UnsynchronizedDeletionError,
    );

    expect(await db.reports.get(report.uuid)).toBeDefined();

    await db.reports.update(report.uuid, { syncStatus: 'sent' });
    await deleteReportSafely(db, report.uuid);
    expect(await db.reports.get(report.uuid)).toBeUndefined();
  });

  it('validates coordinates and input bounds strictly', async () => {
    const db = makeTestDb();
    await expect(
      createIncidentReport(db, {
        category: 'fire',
        title: 'Fire in market',
        description: 'Smoke visible from textile market alley.',
        affectedPeople: 2,
        lifeThreatening: true,
        coordinates: {
          lat: 120,
          lng: 77.5,
          accuracyMeters: 10,
          capturedAt: '2026-12-11T07:00:00.000Z',
          source: 'manual',
        },
        reporterId: 'DEV-TEST3',
        reporterLocale: 'en',
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
