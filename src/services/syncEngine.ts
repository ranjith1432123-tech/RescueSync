import { appendActivityEvent, type ResqDatabase } from '../db/resqDb';
import type { IncidentReport } from '../types/incident';
import type { ActivityEvent } from '../types/timeline';
import { generateUuid } from '../utils/id';
import type { ConnectivityMonitor } from './connectivity';
import type { RemoteTransport } from './supabaseClient';

export interface BackoffOptions {
  baseDelayMs?: number;
  maxDelayMs?: number;
  jitterRatio?: number;
}

/**
 * Deterministic-capable exponential backoff calculation.
 */
export function computeBackoffDelayMs(
  attemptCount: number,
  options: BackoffOptions = {},
  randomValue: number = Math.random(),
): number {
  const base = options.baseDelayMs ?? 2000;
  const max = options.maxDelayMs ?? 60000;
  const jitterRatio = options.jitterRatio ?? 0.2;

  const exponent = Math.max(0, attemptCount - 1);
  const raw = Math.min(max, base * 2 ** exponent);
  const jitter = raw * jitterRatio * (randomValue * 2 - 1);
  return Math.max(500, Math.round(raw + jitter));
}

export interface SyncRunSummary {
  attempted: number;
  sent: number;
  failed: number;
  skippedOffline: boolean;
}

export class SyncEngine {
  private readonly db: ResqDatabase;
  private readonly transport: RemoteTransport;
  private readonly connectivity: ConnectivityMonitor;
  private readonly backoffOptions: BackoffOptions;
  private isSyncing = false;
  private retryTimer: ReturnType<typeof setInterval> | null = null;
  private unsubscribeConnectivity: (() => void) | null = null;
  private listeners: Set<() => void> = new Set();

  constructor(
    db: ResqDatabase,
    transport: RemoteTransport,
    connectivity: ConnectivityMonitor,
    backoffOptions: BackoffOptions = {},
  ) {
    this.db = db;
    this.transport = transport;
    this.connectivity = connectivity;
    this.backoffOptions = backoffOptions;
  }

  startAutoSync(pollIntervalMs: number = 5000): void {
    this.connectivity.start();
    if (!this.unsubscribeConnectivity) {
      let previousOnline = this.connectivity.getState().effectiveOnline;
      this.unsubscribeConnectivity = this.connectivity.subscribe((state) => {
        if (!previousOnline && state.effectiveOnline) {
          void this.syncDueReports({ force: true });
        }
        previousOnline = state.effectiveOnline;
        this.notify();
      });
    }

    if (!this.retryTimer) {
      this.retryTimer = setInterval(() => {
        if (this.connectivity.getState().effectiveOnline) {
          void this.syncDueReports({ force: false });
        }
      }, pollIntervalMs);
    }
  }

  stopAutoSync(): void {
    if (this.unsubscribeConnectivity) {
      this.unsubscribeConnectivity();
      this.unsubscribeConnectivity = null;
    }
    if (this.retryTimer) {
      clearInterval(this.retryTimer);
      this.retryTimer = null;
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }

  async syncDueReports(options: { force?: boolean; now?: Date } = {}): Promise<SyncRunSummary> {
    const force = options.force ?? false;
    const now = options.now ?? new Date();

    if (!this.connectivity.getState().effectiveOnline) {
      return { attempted: 0, sent: 0, failed: 0, skippedOffline: true };
    }

    if (this.isSyncing) {
      return { attempted: 0, sent: 0, failed: 0, skippedOffline: false };
    }

    this.isSyncing = true;
    this.notify();

    let attempted = 0;
    let sent = 0;
    let failed = 0;

    try {
      const candidates = (
        await this.db.reports
          .where('syncStatus')
          .anyOf(['pending', 'failed'])
          .toArray()
      ).filter((report) => report.cancelledAt === null);

      // Prioritize SOS and HIGH priority reports first, then oldest createdAt
      candidates.sort((a, b) => {
        if (a.isSos !== b.isSos) return a.isSos ? -1 : 1;
        const pOrder = { HIGH: 0, MEDIUM: 1, LOW: 2 };
        if (pOrder[a.priority.level] !== pOrder[b.priority.level]) {
          return pOrder[a.priority.level] - pOrder[b.priority.level];
        }
        return a.createdAt.localeCompare(b.createdAt);
      });

      for (const report of candidates) {
        if (!this.connectivity.getState().effectiveOnline) {
          break;
        }
        if (!force && report.syncStatus === 'failed' && report.nextRetryAt) {
          if (Date.parse(report.nextRetryAt) > now.getTime()) {
            continue;
          }
        }

        attempted += 1;
        const ok = await this.syncSingleReport(report, now);
        if (ok) {
          sent += 1;
        } else {
          failed += 1;
        }
      }
    } finally {
      this.isSyncing = false;
      this.notify();
    }

    return { attempted, sent, failed, skippedOffline: false };
  }

  private async syncSingleReport(report: IncidentReport, now: Date): Promise<boolean> {
    const attemptNumber = report.syncAttempts + 1;
    const attemptIso = now.toISOString();

    await this.db.reports.update(report.uuid, {
      syncStatus: 'syncing',
      syncAttempts: attemptNumber,
      lastSyncAttemptAt: attemptIso,
      updatedAt: attemptIso,
    });

    const attemptEvent: ActivityEvent = {
      id: generateUuid(),
      incidentUuid: report.uuid,
      eventType: 'SYNC_ATTEMPTED',
      actorId: 'sync-engine',
      actorRole: 'system',
      timestamp: attemptIso,
      summary: `Sync attempt #${attemptNumber} initiated`,
      metadata: { attemptNumber },
    };
    await appendActivityEvent(this.db, attemptEvent);
    this.notify();

    try {
      const latestReport = await this.db.reports.get(report.uuid);
      if (!latestReport) {
        return false;
      }

      const events = await this.db.activityEvents
        .where('incidentUuid')
        .equals(report.uuid)
        .sortBy('timestamp');

      const result = await this.transport.pushReport(latestReport, events);
      const ackIso = result.acknowledgedAt;

      await this.db.reports.update(report.uuid, {
        syncStatus: 'sent',
        nextRetryAt: null,
        lastSyncError: null,
        serverAcknowledgedAt: ackIso,
        updatedAt: ackIso,
      });

      await appendActivityEvent(this.db, {
        id: generateUuid(),
        incidentUuid: report.uuid,
        eventType: 'SERVER_ACKNOWLEDGED',
        actorId: 'supabase-server',
        actorRole: 'system',
        timestamp: ackIso,
        summary: `Server acknowledged report (${latestReport.uuid})`,
        metadata: { attemptNumber },
      });

      this.notify();
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const delayMs = computeBackoffDelayMs(attemptNumber, this.backoffOptions);
      const nextRetryAt = new Date(now.getTime() + delayMs).toISOString();
      const failedIso = new Date().toISOString();

      await this.db.reports.update(report.uuid, {
        syncStatus: 'failed',
        nextRetryAt,
        lastSyncError: errorMessage,
        updatedAt: failedIso,
      });

      await appendActivityEvent(this.db, {
        id: generateUuid(),
        incidentUuid: report.uuid,
        eventType: 'SYNC_FAILED',
        actorId: 'sync-engine',
        actorRole: 'system',
        timestamp: failedIso,
        summary: `Sync failed (attempt #${attemptNumber}): ${errorMessage}`,
        metadata: {
          attemptNumber,
          nextRetryAt,
          delayMs,
        },
      });

      this.notify();
      return false;
    }
  }
}
