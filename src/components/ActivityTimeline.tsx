import { Clock, User } from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import type { IncidentReport } from '../types/incident';
import type { ActivityEvent } from '../types/timeline';

interface ActivityTimelineProps {
  events: ActivityEvent[];
  reports: IncidentReport[];
  selectedIncidentUuid: string | null;
  onSelectIncidentUuid: (uuid: string | null) => void;
}

const EVENT_BADGE_COLORS: Record<string, string> = {
  SOS_GENERATED: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
  SOS_CANCELLED: 'border-slate-500/45 bg-slate-700/40 text-slate-200',
  REPORT_CREATED: 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200',
  SYNC_ATTEMPTED: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
  SYNC_FAILED: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  SERVER_ACKNOWLEDGED: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200',
  PRIORITY_OVERRIDDEN: 'border-violet-500/45 bg-violet-500/15 text-violet-200',
};

export function ActivityTimeline({
  events,
  reports,
  selectedIncidentUuid,
  onSelectIncidentUuid,
}: ActivityTimelineProps) {
  const { t } = useI18n();

  const visibleEvents = selectedIncidentUuid
    ? events.filter((ev) => ev.incidentUuid === selectedIncidentUuid)
    : events;

  return (
    <div className="space-y-4 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">{t.timelineHeadline}</h2>
          <p className="text-xs text-slate-400">
            Immutable append-only event audit trail with ISO timestamps and actor IDs.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-300">
          Filter Incident:
          <select
            value={selectedIncidentUuid ?? ''}
            onChange={(e) =>
              onSelectIncidentUuid(e.target.value ? e.target.value : null)
            }
            className="max-w-xs rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white focus:border-cyan-400 focus:outline-none"
          >
            <option value="">All Incidents ({events.length} events)</option>
            {reports.map((report) => (
              <option key={report.uuid} value={report.uuid}>
                {report.sosId ? `${report.sosId} · ` : ''}
                {report.title.slice(0, 40)} ({report.uuid.slice(0, 8)})
              </option>
            ))}
          </select>
        </label>
      </div>

      {visibleEvents.length === 0 ? (
        <div className="glass-panel rounded-2xl border-dashed p-10 text-center text-sm text-slate-400">
          {t.timelineEmpty}
        </div>
      ) : (
        <ol className="space-y-2.5">
          {visibleEvents.map((ev) => (
            <li key={ev.id} className="glass-panel rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[11px] font-bold ${
                      EVENT_BADGE_COLORS[ev.eventType] ??
                      'border-slate-700 bg-slate-800 text-slate-200'
                    }`}
                  >
                    {ev.eventType}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-300">
                    <User className="h-3.5 w-3.5 text-slate-500" />
                    {ev.actorId} ({ev.actorRole})
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                  <Clock className="h-3 w-3" />
                  {ev.timestamp}
                </span>
              </div>

              <p className="mt-2 text-sm text-slate-100">{ev.summary}</p>

              <div className="mt-1.5 font-mono text-[11px] text-slate-500">
                Incident: {ev.incidentUuid} · Event: {ev.id}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
