import { afterEach, describe, expect, it } from 'vitest';
import { ResqDatabase } from '../db/resqDb';
import { ConnectivityMonitor } from '../services/connectivity';
import {
  cancelSosBeforeTransmission,
  createIncidentReport,
} from '../services/incidentService';
import type { RemoteTransport } from '../services/supabaseClient';
import { computeBackoffDelayMs, SyncEngine } from '../services/syncEngine';

const openDbs: ResqDatabase[] = [];

function makeTestDb(): ResqDatabase {
  const db = new ResqDatabase(`test_sync_${Math.random().toString(36).slice(2)}`);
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

describe('Sync Engine & Exponential Backoff', () => {
  it('computes exponential backoff with cap', () => {
    const d1 = computeBackoffDelayMs(1, { baseDelayMs: 2000, maxDelayMs: 30000, jitterRatio: 0 }, 0.5);
    const d2 = computeBackoffDelayMs(2, { baseDelayMs: 2000, maxDelayMs: 30000, jitterRatio: 0 }, 0.5);
    const d3 = computeBackoffDelayMs(3, { baseDelayMs: 2000, maxDelayMs: 30000, jitterRatio: 0 }, 0.5);
    const d6 = computeBackoffDelayMs(6, { baseDelayMs: 2000, maxDelayMs: 30000, jitterRatio: 0 }, 0.5);

    expect(d1).toBe(2000);
    expect(d2).toBe(4000);
    expect(d3).toBe(8000);
    expect(d6).toBe(30000);
  });

  it('skips sync while offline and delivers when connectivity returns', async () => {
    const db = makeTestDb();
    const connectivity = new ConnectivityMonitor();
    connectivity.setSimulatedOffline(true);

    const pushedUuids: string[] = [];
    const transport: RemoteTransport = {
      isConfigured: () => true,
      async pushReport(report) {
        pushedUuids.push(report.uuid);
        return { acknowledgedAt: '2026-12-11T08:05:00.000Z' };
      },
    };

    const report = await createIncidentReport(db, {
      category: 'collapse',
      title: 'Wall collapse in Sector 2',
      description: 'Two rooms partially collapsed, rescue team requested.',
      affectedPeople: 4,
      lifeThreatening: true,
      coordinates: null,
      reporterId: 'DEV-SYNC1',
      reporterLocale: 'hi',
    });

    const engine = new SyncEngine(db, transport, connectivity);
    const offlineRun = await engine.syncDueReports();
    expect(offlineRun.skippedOffline).toBe(true);
    expect(pushedUuids).toHaveLength(0);

    connectivity.setSimulatedOffline(false);
    const onlineRun = await engine.syncDueReports();
    expect(onlineRun.sent).toBe(1);
    expect(pushedUuids).toEqual([report.uuid]);

    const updated = await db.reports.get(report.uuid);
    expect(updated?.syncStatus).toBe('sent');
    expect(updated?.serverAcknowledgedAt).toBe('2026-12-11T08:05:00.000Z');

    const events = await db.activityEvents
      .where('incidentUuid')
      .equals(report.uuid)
      .sortBy('timestamp');
    expect(events.map((e) => e.eventType)).toContain('SERVER_ACKNOWLEDGED');
  });

  it('transitions to failed with nextRetryAt on error and retries after backoff', async () => {
    const db = makeTestDb();
    const connectivity = new ConnectivityMonitor();
    let shouldFail = true;

    const transport: RemoteTransport = {
      isConfigured: () => true,
      async pushReport() {
        if (shouldFail) {
          throw new Error('503 Upstream Timeout');
        }
        return { acknowledgedAt: '2026-12-11T08:10:00.000Z' };
      },
    };

    const report = await createIncidentReport(db, {
      category: 'supply',
      title: 'Drinking water shortage',
      description: 'Shelter camp needs clean water packets urgently.',
      affectedPeople: 30,
      lifeThreatening: false,
      coordinates: null,
      reporterId: 'DEV-SYNC2',
      reporterLocale: 'ta',
    });

    const engine = new SyncEngine(db, transport, connectivity, {
      baseDelayMs: 5000,
      maxDelayMs: 60000,
      jitterRatio: 0,
    });

    const t0 = new Date('2026-12-11T08:00:00.000Z');
    const firstRun = await engine.syncDueReports({ now: t0 });
    expect(firstRun.failed).toBe(1);

    const failedReport = await db.reports.get(report.uuid);
    expect(failedReport?.syncStatus).toBe('failed');
    expect(failedReport?.syncAttempts).toBe(1);
    expect(failedReport?.lastSyncError).toContain('503 Upstream Timeout');
    expect(failedReport?.nextRetryAt).toBeTruthy();

    // Before backoff expires, non-forced sync skips it
    shouldFail = false;
    const tEarly = new Date('2026-12-11T08:00:01.000Z');
    const earlyRun = await engine.syncDueReports({ now: tEarly, force: false });
    expect(earlyRun.attempted).toBe(0);

    // After backoff expires, retry succeeds
    const tDue = new Date('2026-12-11T08:00:10.000Z');
    const dueRun = await engine.syncDueReports({ now: tDue, force: false });
    expect(dueRun.sent).toBe(1);
    expect((await db.reports.get(report.uuid))?.syncStatus).toBe('sent');
  });

  it('does not transmit SOS alerts cancelled prior to transmission', async () => {
    const db = makeTestDb();
    const connectivity = new ConnectivityMonitor();
    let pushed = 0;

    const transport: RemoteTransport = {
      isConfigured: () => true,
      async pushReport() {
        pushed += 1;
        return { acknowledgedAt: '2026-12-11T08:15:00.000Z' };
      },
    };

    const sos = await createIncidentReport(db, {
      isSos: true,
      category: 'medical',
      title: 'SOS: Medical Emergency',
      description: '',
      affectedPeople: null,
      lifeThreatening: true,
      coordinates: null,
      reporterId: 'DEV-SOS1',
      reporterLocale: 'en',
    });

    await cancelSosBeforeTransmission(db, sos.uuid, 'DEV-SOS1', 'Accidental tap');

    const engine = new SyncEngine(db, transport, connectivity);
    const run = await engine.syncDueReports({ force: true });
    expect(run.attempted).toBe(0);
    expect(pushed).toBe(0);
  });
});
