import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Antenna,
  ArrowRight,
  Bluetooth,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  FilePlus2,
  Headset,
  History,
  Info,
  LifeBuoy,
  Map as MapIcon,
  MapPin,
  Radio,
  RefreshCw,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import type { ConnectivityState } from '../services/connectivity';
import type { SyncRunSummary } from '../services/syncEngine';
import type { RescueTeam } from '../types/controlRoom';
import type { IncidentReport } from '../types/incident';
import type { PriorityLevel } from '../types/priority';
import type { ActivityEvent } from '../types/timeline';
import { AnimatedCounter } from './ui/AnimatedCounter';
import { SkeletonCard } from './ui/SkeletonCard';

interface CommandCentreProps {
  reports: IncidentReport[];
  events: ActivityEvent[];
  relayPacketCount: number;
  hamMessageCount: number;
  rescueTeams: RescueTeam[];
  loading: boolean;
  connectivity: ConnectivityState;
  supabaseConfigured: boolean;
  lastSyncSummary: SyncRunSummary | null;
  isSyncRunning: boolean;
  onSyncNow: () => void;
  onToggleSimulatedOffline: () => void;
  onNavigateTab: (
    tab: 'sos' | 'map' | 'control' | 'ham' | 'safety' | 'mesh' | 'report' | 'queue' | 'timeline',
  ) => void;
  onInspectTimeline: (uuid: string) => void;
}

export function CommandCentre({
  reports,
  events,
  relayPacketCount,
  hamMessageCount,
  rescueTeams,
  loading,
  connectivity,
  supabaseConfigured,
  lastSyncSummary,
  isSyncRunning,
  onSyncNow,
  onToggleSimulatedOffline,
  onNavigateTab,
  onInspectTimeline,
}: CommandCentreProps) {
  const { t } = useI18n();

  const availableTeams = rescueTeams.filter((tm) => tm.status === 'available').length;
  const onWayTeams = rescueTeams.filter((tm) => tm.status === 'on_the_way').length;
  const busyTeams = rescueTeams.filter((tm) => tm.status === 'busy').length;

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
      </div>
    );
  }

  const activeReports = reports.filter((r) => r.cancelledAt === null);
  const cancelledCount = reports.length - activeReports.length;
  const sentCount = activeReports.filter((r) => r.syncStatus === 'sent').length;
  const failedCount = activeReports.filter((r) => r.syncStatus === 'failed').length;
  const queuedCount = activeReports.filter((r) => r.syncStatus !== 'sent').length;
  const pendingSosCount = activeReports.filter(
    (r) => r.isSos && r.syncStatus !== 'sent',
  ).length;
  const totalSosCount = activeReports.filter((r) => r.isSos).length;
  const criticalCount = activeReports.filter(
    (r) => r.priority.level === 'HIGH',
  ).length;

  const priorityCounts: Record<PriorityLevel, number> = {
    HIGH: activeReports.filter((r) => r.priority.level === 'HIGH').length,
    MEDIUM: activeReports.filter((r) => r.priority.level === 'MEDIUM').length,
    LOW: activeReports.filter((r) => r.priority.level === 'LOW').length,
  };
  const reliabilityWarnings = activeReports.filter(
    (r) => r.priority.hasReliabilityWarning,
  ).length;

  const priorityOrder: Record<PriorityLevel, number> = {
    HIGH: 0,
    MEDIUM: 1,
    LOW: 2,
  };

  const watchlist = [...activeReports]
    .sort((a, b) => {
      if (a.isSos !== b.isSos) return a.isSos ? -1 : 1;
      if (priorityOrder[a.priority.level] !== priorityOrder[b.priority.level]) {
        return priorityOrder[a.priority.level] - priorityOrder[b.priority.level];
      }
      return b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, 5);

  const recentEvents = events.slice(0, 6);

  return (
    <div className="space-y-6 text-left">
      {/* Live KPI Strip */}
      <section aria-label="Live operational counters" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-panel rounded-2xl p-5 transition hover:border-cyan-500/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Reports Received
            </span>
            <Activity className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <AnimatedCounter
              value={reports.length}
              className="font-mono text-3xl font-extrabold text-white"
            />
            <span className="text-xs text-slate-400">
              {sentCount} sent · {cancelledCount} cancelled
            </span>
          </div>
        </div>

        <div
          className={`glass-panel rounded-2xl p-5 transition ${
            criticalCount > 0
              ? 'border-rose-500/45 bg-rose-950/20 hover:border-rose-400/70'
              : 'hover:border-emerald-500/40'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Critical Incidents
            </span>
            <AlertOctagon
              className={`h-4 w-4 ${
                criticalCount > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <AnimatedCounter
              value={criticalCount}
              className={`font-mono text-3xl font-extrabold ${
                criticalCount > 0 ? 'text-rose-300' : 'text-emerald-300'
              }`}
            />
            <span className="text-xs text-slate-400">
              {criticalCount > 0 ? 'HIGH priority active' : 'No critical alerts'}
            </span>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 transition hover:border-rose-500/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Pending SOS Queue
            </span>
            <Radio className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <AnimatedCounter
              value={pendingSosCount}
              className="font-mono text-3xl font-extrabold text-white"
            />
            <span className="text-xs text-slate-400">
              {totalSosCount} active SOS total
            </span>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 transition hover:border-violet-500/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Offline / Unsynced
            </span>
            <CloudOff className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <AnimatedCounter
              value={queuedCount}
              className="font-mono text-3xl font-extrabold text-cyan-300"
            />
            <span className="text-xs text-slate-400">
              {failedCount > 0 ? `${failedCount} failed retrying` : 'Saved in IndexedDB'}
            </span>
          </div>
        </div>
      </section>

      {/* Priority Distribution & Network Health */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass-panel rounded-2xl p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">Priority Distribution</h2>
              <p className="text-xs text-slate-400">
                Computed deterministically from active local reports ({activeReports.length})
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('queue')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:border-cyan-500/40 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
            >
              Open Triage Queue
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {(
              [
                {
                  level: 'HIGH',
                  label: 'HIGH — Immediate Dispatch',
                  barClass: 'bg-rose-500',
                  badgeClass: 'text-rose-300 border-rose-500/40 bg-rose-500/15',
                  Icon: AlertOctagon,
                },
                {
                  level: 'MEDIUM',
                  label: 'MEDIUM — Urgent Response',
                  barClass: 'bg-amber-400',
                  badgeClass: 'text-amber-300 border-amber-500/40 bg-amber-500/15',
                  Icon: AlertTriangle,
                },
                {
                  level: 'LOW',
                  label: 'LOW — Monitored Queue',
                  barClass: 'bg-emerald-400',
                  badgeClass: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15',
                  Icon: CheckCircle2,
                },
              ] as const
            ).map(({ level, label, barClass, badgeClass, Icon }) => {
              const count = priorityCounts[level];
              const pct =
                activeReports.length > 0
                  ? Math.round((count / activeReports.length) * 100)
                  : 0;
              return (
                <div key={level} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-200">
                      <span
                        className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-bold ${badgeClass}`}
                      >
                        <Icon className="h-3 w-3" />
                        {level}
                      </span>
                      <span>{label}</span>
                    </span>
                    <span className="font-mono text-slate-300">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${barClass}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-2.5 text-xs text-slate-300">
            <span className="inline-flex items-center gap-2">
              <Info className="h-4 w-4 text-cyan-400" />
              Reports flagged for missing or low-accuracy metadata:
            </span>
            <span className="font-mono font-bold text-amber-300">
              {reliabilityWarnings}
            </span>
          </div>
        </section>

        <section className="glass-panel rounded-2xl p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Network & Sync Health</h2>
            <Cloud className="h-4 w-4 text-violet-400" />
          </div>

          <div className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5">
              <span className="text-slate-400">Device Connectivity</span>
              <span
                className={`font-semibold ${
                  connectivity.simulatedOffline
                    ? 'text-amber-300'
                    : connectivity.effectiveOnline
                      ? 'text-emerald-300'
                      : 'text-rose-300'
                }`}
              >
                {connectivity.simulatedOffline
                  ? 'Simulated Offline'
                  : connectivity.effectiveOnline
                    ? 'Browser Online'
                    : 'Browser Offline'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5">
              <span className="text-slate-400">Supabase Backend</span>
              <span
                className={`font-semibold ${
                  supabaseConfigured ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {supabaseConfigured ? 'Configured (Anon Key)' : 'Not Configured'}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3.5 py-2.5">
              <span className="text-slate-400">Last Sync Run</span>
              <span className="font-mono text-slate-200">
                {lastSyncSummary
                  ? lastSyncSummary.skippedOffline
                    ? 'Skipped (Offline)'
                    : `${lastSyncSummary.sent} sent / ${lastSyncSummary.failed} failed`
                  : 'Auto-sync active (5s)'}
              </span>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isSyncRunning || !connectivity.effectiveOnline || queuedCount === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncRunning ? 'animate-spin' : ''}`} />
              Sync Now
            </button>

            <button
              type="button"
              onClick={onToggleSimulatedOffline}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 active:scale-[0.98]"
            >
              <WifiOff className="h-3.5 w-3.5 text-amber-400" />
              {connectivity.simulatedOffline ? t.resumeOnlineBtn : t.simulateOfflineBtn}
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('sos')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25 active:scale-[0.98]"
            >
              <Radio className="h-3.5 w-3.5" />
              SOS Portal
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('report')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20 active:scale-[0.98]"
            >
              <FilePlus2 className="h-3.5 w-3.5" />
              New Report
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('mesh')}
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3 py-2.5 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/25 active:scale-[0.98]"
            >
              <Bluetooth className="h-3.5 w-3.5" />
              RescueMesh Bluetooth Simulator ({relayPacketCount} packets)
            </button>
          </div>
        </section>
      </div>

      {/* Field Operations Quick Launch Strip: Map, Control Room, HAM Radio, Survival Safety */}
      <section aria-label="Field operations modules" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigateTab('map')}
          className="glass-panel flex flex-col justify-between rounded-2xl p-4 text-left transition hover:border-cyan-400/50"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Emergency Map
            </span>
            <MapIcon className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 text-xs text-slate-300">
            Live GPS markers, shelters, hazards, distance &amp; active dispatch routes.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('control')}
          className="glass-panel flex flex-col justify-between rounded-2xl p-4 text-left transition hover:border-emerald-400/50"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Control Room &amp; Teams
            </span>
            <Headset className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-xs text-slate-200">
            {availableTeams} Available · {onWayTeams} On Way · {busyTeams} Busy
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('ham')}
          className="glass-panel flex flex-col justify-between rounded-2xl p-4 text-left transition hover:border-amber-400/50"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
              HAM Radio Transceiver
            </span>
            <Antenna className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-xs text-slate-300">
            VHF/HF presets, CW Morse SOS beacon, APRS packets ({hamMessageCount} logs).
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('safety')}
          className="glass-panel flex flex-col justify-between rounded-2xl p-4 text-left transition hover:border-rose-400/50"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-300">
              Survival Precautions
            </span>
            <LifeBuoy className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 text-xs text-slate-300">
            Offline disaster DOs &amp; DON&apos;Ts, 60-sec actions &amp; voice readback.
          </p>
        </button>
      </section>

      {/* Priority Watchlist & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass-panel rounded-2xl p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Active Incident Watchlist</h2>
            <span className="font-mono text-xs text-slate-400">Top {watchlist.length}</span>
          </div>

          {watchlist.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-8 text-center text-xs text-slate-400">
              No active incidents stored locally yet. Trigger an SOS or create a report to
              populate live command metrics.
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {watchlist.map((report) => (
                <div
                  key={report.uuid}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 transition hover:border-slate-700"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {report.isSos && (
                        <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          <ShieldAlert className="h-3 w-3" />
                          {report.sosId}
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                          report.priority.level === 'HIGH'
                            ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                            : report.priority.level === 'MEDIUM'
                              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                              : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {report.priority.level} ({report.priority.score})
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">
                        {t.syncStatuses[report.syncStatus]}
                      </span>
                    </div>
                    <p className="truncate text-sm font-semibold text-slate-100">
                      {report.title}
                    </p>
                    <p className="flex items-center gap-2 text-[11px] text-slate-400">
                      <MapPin className="h-3 w-3 text-cyan-400" />
                      {report.coordinates
                        ? `${report.coordinates.lat}, ${report.coordinates.lng}`
                        : 'Location unavailable'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectTimeline(report.uuid)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                  >
                    <History className="h-3.5 w-3.5" />
                    Timeline
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="glass-panel rounded-2xl p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Recent Activity Feed</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('timeline')}
              className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
            >
              View All
            </button>
          </div>

          {recentEvents.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-8 text-center text-xs text-slate-400">
              No immutable audit events recorded yet.
            </div>
          ) : (
            <ol className="mt-4 space-y-2.5">
              {recentEvents.map((ev) => (
                <li key={ev.id}>
                  <button
                    type="button"
                    onClick={() => onInspectTimeline(ev.incidentUuid)}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-left transition hover:border-cyan-500/35 hover:bg-slate-900/90 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                        {ev.eventType}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                        <Clock className="h-3 w-3" />
                        {ev.timestamp.slice(11, 19)}Z
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-200">
                      {ev.summary}
                    </p>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
