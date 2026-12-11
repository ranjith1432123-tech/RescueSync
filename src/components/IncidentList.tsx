import {
  AlertOctagon,
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  MapPin,
  ShieldAlert,
  Users,
  Volume2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ResqDatabase } from '../db/resqDb';
import { useI18n } from '../i18n/useI18n';
import {
  cancelSosBeforeTransmission,
  overrideIncidentPriority,
} from '../services/incidentService';
import type { IncidentReport } from '../types/incident';
import type { PriorityLevel } from '../types/priority';
import type { VoiceRecordingRecord } from '../types/voice';
import { SkeletonCard } from './ui/SkeletonCard';
import { useToast } from './ui/useToast';

function VoiceAudioClip({ recording }: { recording: VoiceRecordingRecord }) {
  const objectUrl = useMemo(
    () => URL.createObjectURL(recording.audioBlob),
    [recording.audioBlob],
  );

  useEffect(() => {
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-500/30 bg-violet-950/25 px-3 py-2 text-xs">
      <div className="flex items-center gap-2 text-violet-200">
        <Volume2 className="h-3.5 w-3.5 text-violet-400" />
        <span className="font-mono">
          {recording.speechLangTag} · {(recording.durationMs / 1000).toFixed(1)}s
        </span>
        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
          {recording.uploadStatus}
        </span>
      </div>
      <audio controls src={objectUrl} className="h-7 max-w-[240px]" />
    </div>
  );
}

interface IncidentListProps {
  db: ResqDatabase;
  reports: IncidentReport[];
  voiceRecordings: VoiceRecordingRecord[];
  loading: boolean;
  coordinatorMode: boolean;
  deviceActorId: string;
  onInspectTimeline: (uuid: string) => void;
}

type QueueFilter = 'all' | 'sos' | 'unsynced' | 'high';

const PRIORITY_BADGE_STYLES: Record<PriorityLevel, string> = {
  HIGH: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
  MEDIUM: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
  LOW: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200',
};

const PRIORITY_ICONS = {
  HIGH: AlertOctagon,
  MEDIUM: AlertTriangle,
  LOW: CheckCircle2,
} as const;

const SYNC_BADGE_STYLES = {
  pending: 'border-slate-600 bg-slate-800/80 text-slate-200',
  syncing: 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200',
  sent: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200',
  failed: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
} as const;

export function IncidentList({
  db,
  reports,
  voiceRecordings,
  loading,
  coordinatorMode,
  deviceActorId,
  onInspectTimeline,
}: IncidentListProps) {
  const { t } = useI18n();
  const { pushToast } = useToast();

  const [filter, setFilter] = useState<QueueFilter>('all');
  const [expandedReasons, setExpandedReasons] = useState<Record<string, boolean>>({});
  const [overrideTargetUuid, setOverrideTargetUuid] = useState<string | null>(null);
  const [overrideLevel, setOverrideLevel] = useState<PriorityLevel>('HIGH');
  const [overrideReason, setOverrideReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = reports.filter((report) => {
    if (filter === 'sos') return report.isSos;
    if (filter === 'unsynced') return report.syncStatus !== 'sent';
    if (filter === 'high') return report.priority.level === 'HIGH';
    return true;
  });

  const toggleExpand = (uuid: string) => {
    setExpandedReasons((prev) => ({ ...prev, [uuid]: !(prev[uuid] ?? true) }));
  };

  const handleApplyOverride = async (uuid: string) => {
    setActionError(null);
    try {
      await overrideIncidentPriority(
        db,
        uuid,
        overrideLevel,
        coordinatorMode ? `COORD-${deviceActorId}` : deviceActorId,
        overrideReason,
      );
      setOverrideTargetUuid(null);
      setOverrideReason('');
      pushToast({
        title: `Priority overridden to ${overrideLevel}`,
        description: 'Recorded in append-only audit timeline.',
        variant: 'info',
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleQuickSosCancel = async (report: IncidentReport) => {
    setActionError(null);
    try {
      await cancelSosBeforeTransmission(
        db,
        report.uuid,
        deviceActorId,
        'Cancelled from queue prior to transmission',
      );
      pushToast({
        title: `SOS ${report.sosId} cancelled`,
        description: 'Audited prior to server transmission.',
        variant: 'info',
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <SkeletonCard lines={4} />
        <SkeletonCard lines={3} />
      </div>
    );
  }

  return (
    <div className="space-y-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">{t.queueHeadline}</h2>
          <p className="text-xs text-slate-400">{t.translatedUiNote}</p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', `All (${reports.length})`],
              ['sos', 'SOS Only'],
              ['unsynced', 'Unsynced'],
              ['high', 'High Priority'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                filter === key
                  ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-600 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-200"
        >
          {actionError}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl border-dashed p-10 text-center text-sm text-slate-400">
          {t.queueEmpty}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((report) => {
            const canCancelSos =
              report.isSos &&
              report.cancelledAt === null &&
              (report.syncStatus === 'pending' || report.syncStatus === 'failed');
            const PriorityIcon = PRIORITY_ICONS[report.priority.level];
            const isExpanded = expandedReasons[report.uuid] ?? true;

            return (
              <article
                key={report.uuid}
                className="glass-panel rounded-2xl p-5 transition hover:border-slate-600/80"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {report.isSos && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2 py-0.5 font-mono text-xs font-bold text-white">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          {report.sosId}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold ${PRIORITY_BADGE_STYLES[report.priority.level]}`}
                      >
                        <PriorityIcon className="h-3.5 w-3.5" />
                        {t.priorities[report.priority.level]} ({report.priority.score})
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${SYNC_BADGE_STYLES[report.syncStatus]}`}
                      >
                        {t.syncStatuses[report.syncStatus]}
                      </span>
                      <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-xs font-medium text-slate-300">
                        {t.categories[report.category]}
                      </span>
                      {report.cancelledAt && (
                        <span className="rounded-md border border-slate-600 bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-200">
                          {t.sosCancelledBadge}
                        </span>
                      )}
                    </div>

                    <div className="pt-1">
                      <span className="mr-2 rounded border border-violet-500/30 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-200">
                        {t.originalMessageBadge} · {report.reporterLocale.toUpperCase()}
                      </span>
                      <h3 className="mt-1.5 text-base font-bold text-white">
                        {report.title}
                      </h3>
                      <p className="mt-1 text-sm text-slate-300">{report.description}</p>
                    </div>
                  </div>

                  <div className="text-right font-mono text-[11px] text-slate-400">
                    <div>UUID: {report.uuid.slice(0, 8)}…</div>
                    <div>Attempts: {report.syncAttempts}</div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-4 border-t border-slate-800 pt-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-slate-500" />
                    {report.createdAt}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-slate-500" />
                    {report.affectedPeople === null
                      ? 'Affected: Unknown'
                      : `Affected: ${report.affectedPeople}`}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                    {report.coordinates
                      ? `${report.coordinates.lat}, ${report.coordinates.lng} (${report.locationStatus})`
                      : 'Location unavailable'}
                    {report.locationNote ? ` — ${report.locationNote}` : ''}
                  </span>
                </div>

                {report.lastSyncError && (
                  <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-950/35 px-3 py-2 text-xs text-amber-200">
                    <strong>Last sync error:</strong> {report.lastSyncError}
                    {report.nextRetryAt && (
                      <span className="ml-2 font-mono text-amber-300">
                        (Next retry: {report.nextRetryAt})
                      </span>
                    )}
                  </div>
                )}

                {(() => {
                  const clips = voiceRecordings.filter(
                    (rec) => rec.incidentUuid === report.uuid,
                  );
                  if (clips.length === 0) return null;
                  return (
                    <div className="mt-3 space-y-2">
                      {clips.map((clip) => (
                        <VoiceAudioClip key={clip.id} recording={clip} />
                      ))}
                    </div>
                  );
                })()}

                <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <button
                    type="button"
                    onClick={() => toggleExpand(report.uuid)}
                    aria-expanded={isExpanded}
                    className="flex w-full items-center justify-between gap-2 text-left focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                  >
                    <span className="text-xs font-bold text-slate-200">
                      {t.priorityReasonsLabel} ({report.priority.reasons.length})
                    </span>
                    <div className="flex items-center gap-2">
                      {report.priority.hasReliabilityWarning && (
                        <span className="rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                          Reliability / Missing Info Flag
                        </span>
                      )}
                      {report.priority.override && (
                        <span className="rounded border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-200">
                          Computed: {report.priority.computedLevel} → Overridden:{' '}
                          {report.priority.level}
                        </span>
                      )}
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <ul className="mt-2.5 grid gap-1.5 border-t border-slate-800/80 pt-2.5 text-xs text-slate-300 sm:grid-cols-2">
                      {report.priority.reasons.map((reason, idx) => (
                        <li
                          key={`${report.uuid}-reason-${idx}`}
                          className="flex items-start gap-1.5"
                        >
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                          <span>
                            {reason.detail}{' '}
                            {reason.points > 0 && (
                              <span className="font-mono text-cyan-300">
                                (+{reason.points})
                              </span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                  {canCancelSos && (
                    <button
                      type="button"
                      onClick={() => handleQuickSosCancel(report)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      {t.sosCancelBtn}
                    </button>
                  )}

                  {coordinatorMode && (
                    <button
                      type="button"
                      onClick={() => {
                        setOverrideTargetUuid(
                          overrideTargetUuid === report.uuid ? null : report.uuid,
                        );
                        setOverrideLevel(report.priority.level);
                      }}
                      className="rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                    >
                      {t.overridePriorityBtn}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onInspectTimeline(report.uuid)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:border-cyan-500/40 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                  >
                    <History className="h-3.5 w-3.5" />
                    Activity Timeline
                  </button>
                </div>

                {coordinatorMode && overrideTargetUuid === report.uuid && (
                  <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl border border-violet-500/35 bg-violet-950/30 p-3">
                    <label className="text-xs font-semibold text-violet-200">
                      New Level
                      <select
                        value={overrideLevel}
                        onChange={(e) =>
                          setOverrideLevel(e.target.value as PriorityLevel)
                        }
                        className="mt-1 block rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                      >
                        <option value="HIGH">HIGH</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="LOW">LOW</option>
                      </select>
                    </label>
                    <label className="min-w-[220px] flex-1 text-xs font-semibold text-violet-200">
                      Coordinator Justification (required)
                      <input
                        type="text"
                        value={overrideReason}
                        onChange={(e) => setOverrideReason(e.target.value)}
                        placeholder="e.g. Verified medical evacuation helicopter needed"
                        className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => handleApplyOverride(report.uuid)}
                      className="rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                    >
                      Apply Override
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
