import {
  AlertTriangle,
  Ban,
  Building2,
  CheckCircle2,
  Clock,
  Droplets,
  Flame,
  HeartPulse,
  Lock,
  MapPin,
  Minus,
  Package,
  Plus,
  Radio,
  ShieldAlert,
  Users,
  Wrench,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { ResqDatabase } from '../db/resqDb';
import { useI18n } from '../i18n/useI18n';
import { captureBrowserLocation } from '../services/geolocation';
import {
  cancelSosBeforeTransmission,
  createIncidentReport,
} from '../services/incidentService';
import { linkVoiceRecordingsToIncident } from '../services/voiceService';
import type {
  Coordinates,
  IncidentCategory,
  IncidentReport,
} from '../types/incident';
import type { VoiceRecordingRecord } from '../types/voice';
import { useToast } from './ui/useToast';
import { VoiceTypingControl } from './VoiceTypingControl';

interface SosPanelProps {
  db: ResqDatabase;
  deviceActorId: string;
  latestSosReport: IncidentReport | null;
  onInspectTimeline: (uuid: string) => void;
}

const CATEGORY_META: ReadonlyArray<{
  id: IncidentCategory;
  Icon: typeof HeartPulse;
}> = [
  { id: 'medical', Icon: HeartPulse },
  { id: 'trapped', Icon: Users },
  { id: 'collapse', Icon: Building2 },
  { id: 'fire', Icon: Flame },
  { id: 'flood', Icon: Droplets },
  { id: 'utility', Icon: Zap },
  { id: 'supply', Icon: Package },
  { id: 'other', Icon: Wrench },
];

export function SosPanel({
  db,
  deviceActorId,
  latestSosReport,
  onInspectTimeline,
}: SosPanelProps) {
  const { locale, t } = useI18n();
  const { pushToast } = useToast();

  const [category, setCategory] = useState<IncidentCategory>('medical');
  const [lifeThreatening, setLifeThreatening] = useState(true);
  const [affectedCount, setAffectedCount] = useState<number | null>(1);
  const [description, setDescription] = useState('');
  const [pendingRecordingIds, setPendingRecordingIds] = useState<string[]>([]);
  const [coordinates, setCoordinates] = useState<Coordinates | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [capturingGps, setCapturingGps] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Pre-transmission cancellation state
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const handleCaptureGps = async () => {
    setCapturingGps(true);
    setGpsStatus(null);
    const result = await captureBrowserLocation();
    setCapturingGps(false);
    if (result.ok && result.coordinates) {
      setCoordinates(result.coordinates);
      setGpsStatus(
        `${result.coordinates.lat}, ${result.coordinates.lng} (±${result.coordinates.accuracyMeters ?? '?'}m)`,
      );
      pushToast({
        title: 'GPS coordinates captured',
        description: `${result.coordinates.lat}, ${result.coordinates.lng}`,
        variant: 'success',
      });
    } else {
      setCoordinates(null);
      setGpsStatus(result.error ?? t.sosLocationUnavailable);
      pushToast({
        title: 'GPS unavailable',
        description: result.error ?? t.sosLocationUnavailable,
        variant: 'warning',
      });
    }
  };

  const handleDirectSosSubmit = async () => {
    if (submitting) return;
    setErrorMessage(null);
    setCancelError(null);
    setSubmitting(true);

    try {
      let coords = coordinates;
      if (!coords && typeof navigator !== 'undefined' && navigator.geolocation) {
        const gpsTry = await captureBrowserLocation(2500);
        if (gpsTry.ok && gpsTry.coordinates) {
          coords = gpsTry.coordinates;
          setCoordinates(coords);
          setGpsStatus(
            `${coords.lat}, ${coords.lng} (±${coords.accuracyMeters ?? '?'}m)`,
          );
        } else {
          setGpsStatus(gpsTry.error ?? t.sosLocationUnavailable);
        }
      }

      const created = await createIncidentReport(db, {
        isSos: true,
        category,
        title: `SOS: ${t.categories[category]}`,
        description,
        affectedPeople: affectedCount,
        lifeThreatening,
        coordinates: coords,
        reporterId: deviceActorId,
        reporterLocale: locale,
      });

      if (pendingRecordingIds.length > 0) {
        await linkVoiceRecordingsToIncident(db, pendingRecordingIds, created.uuid);
        setPendingRecordingIds([]);
      }

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(50);
      }

      setDescription('');
      pushToast({
        title: `Emergency SOS saved offline (${created.sosId})`,
        description: `Priority: ${created.priority.level} · Queued in IndexedDB`,
        variant: 'error',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(msg);
      pushToast({
        title: 'SOS submission failed',
        description: msg,
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelSos = async () => {
    if (!latestSosReport) return;
    setCancelError(null);
    setCancelling(true);
    try {
      await cancelSosBeforeTransmission(
        db,
        latestSosReport.uuid,
        deviceActorId,
        cancelReason,
      );
      setCancelReason('');
      pushToast({
        title: `SOS ${latestSosReport.sosId} cancelled`,
        description: 'Pre-transmission cancellation recorded in audit timeline.',
        variant: 'info',
      });
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : String(err));
    } finally {
      setCancelling(false);
    }
  };

  const canCancelLatestSos =
    latestSosReport !== null &&
    latestSosReport.cancelledAt === null &&
    (latestSosReport.syncStatus === 'pending' || latestSosReport.syncStatus === 'failed');

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Direct One-Tap Emergency SOS Controls */}
      <section className="glass-panel-elevated rounded-2xl border-rose-500/30 p-5 text-left sm:p-6 lg:col-span-7">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-300">
            <Radio className="h-3.5 w-3.5" />
            Offline-First Beacon
          </span>
          <h2 className="mt-2 text-xl font-extrabold text-white sm:text-2xl">
            {t.sosHeadline}
          </h2>
          <p className="mt-1 text-xs text-slate-300 sm:text-sm">{t.sosSubheadline}</p>
        </div>

        {/* Quick Incident Categories */}
        <div className="mt-5">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t.sosCategoryLabel}
          </span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CATEGORY_META.map(({ id, Icon }) => {
              const selected = category === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCategory(id)}
                  aria-pressed={selected}
                  className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                    selected
                      ? 'border-cyan-400 bg-cyan-500/15 text-white shadow-sm shadow-cyan-950/60'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${selected ? 'text-cyan-300' : 'text-slate-400'}`}
                  />
                  <span className="text-xs font-semibold leading-tight">
                    {t.categories[id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Urgency Selection & People Affected */}
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Urgency Level
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={lifeThreatening}
                onClick={() => setLifeThreatening(true)}
                className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                  lifeThreatening
                    ? 'border-rose-400 bg-rose-500/20 text-rose-100'
                    : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                Life-Threatening
              </button>
              <button
                type="button"
                aria-pressed={!lifeThreatening}
                onClick={() => setLifeThreatening(false)}
                className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                  !lifeThreatening
                    ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                    : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                }`}
              >
                Urgent Rescue
              </button>
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t.sosPeopleLabel}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Decrease affected people"
                onClick={() =>
                  setAffectedCount((prev) =>
                    prev === null ? 1 : Math.max(1, prev - 1),
                  )
                }
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="number"
                min={1}
                step={1}
                aria-label={t.sosPeopleLabel}
                value={affectedCount ?? ''}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  if (!val) {
                    setAffectedCount(null);
                    return;
                  }
                  const n = Number(val);
                  if (Number.isInteger(n) && n >= 1) {
                    setAffectedCount(n);
                  }
                }}
                placeholder="?"
                className="h-10 w-20 rounded-xl border border-slate-700 bg-slate-950 text-center font-mono text-sm font-bold text-white focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="button"
                aria-label="Increase affected people"
                onClick={() =>
                  setAffectedCount((prev) => (prev === null ? 1 : prev + 1))
                }
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-pressed={affectedCount === null}
                onClick={() =>
                  setAffectedCount((prev) => (prev === null ? 1 : null))
                }
                className={`h-10 rounded-xl border px-3 text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                  affectedCount === null
                    ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                Unknown
              </button>
            </div>
          </div>
        </div>

        {/* Situation Note + Multilingual Voice Typing */}
        <div className="mt-4 space-y-2.5">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t.sosDescriptionLabel}
            </span>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.sosDescriptionPlaceholder}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </label>

          <VoiceTypingControl
            db={db}
            defaultLocale={locale}
            onAppendTranscript={(chunk) =>
              setDescription((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk))
            }
            onVoiceRecordingSaved={(rec: VoiceRecordingRecord) =>
              setPendingRecordingIds((prev) => [...prev, rec.id])
            }
          />
          {pendingRecordingIds.length > 0 && (
            <p className="text-xs font-medium text-emerald-300">
              {pendingRecordingIds.length} offline audio clip(s) ready to attach to SOS.
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <MapPin
              className={`h-4 w-4 shrink-0 ${
                coordinates ? 'text-emerald-400' : 'text-amber-400'
              }`}
            />
            <span>
              {gpsStatus ??
                (coordinates
                  ? `${coordinates.lat}, ${coordinates.lng}`
                  : t.sosLocationUnavailable)}
            </span>
          </div>
          <button
            type="button"
            onClick={handleCaptureGps}
            disabled={capturingGps}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none disabled:opacity-50"
          >
            {capturingGps ? 'Locating...' : t.sosCaptureGpsBtn}
          </button>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-200"
          >
            {errorMessage}
          </div>
        )}

        {/* Direct One-Tap SOS Button */}
        <div className="mt-6 space-y-2">
          <div className="relative">
            <span
              aria-hidden="true"
              className="animate-sos-ring pointer-events-none absolute inset-0 rounded-2xl border-2 border-rose-500/50"
            />
            <button
              type="button"
              disabled={submitting}
              onClick={() => {
                void handleDirectSosSubmit();
              }}
              className="relative flex w-full items-center justify-center gap-3 rounded-2xl border border-rose-400/50 bg-gradient-to-r from-rose-600 to-rose-700 px-6 py-6 text-lg font-extrabold tracking-wide text-white shadow-xl shadow-rose-950/60 transition hover:from-rose-500 hover:to-rose-600 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none disabled:opacity-60"
            >
              <Radio className="h-6 w-6" />
              <span>{submitting ? t.sosTriggeringLabel : t.sosButtonLabel}</span>
            </button>
          </div>
          <p className="text-center text-[11px] text-slate-400">{t.sosDirectHint}</p>
        </div>
      </section>

      {/* Right: Offline Saved & Transmission Status */}
      <section className="glass-panel rounded-2xl p-5 text-left sm:p-6 lg:col-span-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">Latest SOS Transmission Status</h3>
          <ShieldAlert className="h-4 w-4 text-rose-400" />
        </div>

        {!latestSosReport ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-6 text-center text-xs text-slate-400">
            No Emergency SOS triggered on this device yet. Tap SEND EMERGENCY SOS to store an
            offline distress beacon immediately.
          </div>
        ) : (
          <div className="mt-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 font-mono text-xs font-bold text-rose-200">
                {latestSosReport.sosId}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                  latestSosReport.syncStatus === 'sent'
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                    : latestSosReport.syncStatus === 'failed'
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                      : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {t.syncStatuses[latestSosReport.syncStatus]}
              </span>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 px-3 py-2 text-xs text-emerald-200">
              Saved locally in IndexedDB · UUID:{' '}
              <span className="font-mono text-[11px]">{latestSosReport.uuid}</span>
            </div>

            <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              <span>{latestSosReport.createdAt}</span>
            </div>

            {latestSosReport.lastSyncError && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-950/35 p-3 text-xs text-amber-200">
                <span className="font-semibold">Sync Error:</span>{' '}
                {latestSosReport.lastSyncError}
                {latestSosReport.nextRetryAt && (
                  <div className="mt-1 font-mono text-[11px] text-amber-300">
                    Next retry: {latestSosReport.nextRetryAt}
                  </div>
                )}
              </div>
            )}

            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  {t.priorities[latestSosReport.priority.level]}
                </span>
                <span className="font-mono text-xs text-cyan-300">
                  {t.priorityComputedLabel}: {latestSosReport.priority.score}
                </span>
              </div>
              <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                {latestSosReport.priority.reasons.map((reason, idx) => (
                  <li key={`${reason.code}-${idx}`} className="flex items-start gap-1.5">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    <span>{reason.detail}</span>
                  </li>
                ))}
              </ul>
            </div>

            {latestSosReport.cancelledAt ? (
              <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-3 text-xs text-slate-200">
                <div className="flex items-center gap-1.5 font-bold">
                  <Ban className="h-4 w-4 text-slate-400" />
                  {t.sosCancelledBadge}
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-400">
                  {latestSosReport.cancelledAt}
                </div>
                <div className="mt-1">Reason: {latestSosReport.cancellationReason}</div>
              </div>
            ) : canCancelLatestSos ? (
              <div className="space-y-2 rounded-xl border border-rose-500/30 bg-rose-950/20 p-3.5">
                <label className="block text-xs font-semibold text-slate-200">
                  Pre-transmission cancellation reason (audited)
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="e.g. False trigger / resolved safely"
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </label>
                {cancelError && (
                  <p className="text-xs font-medium text-rose-300">{cancelError}</p>
                )}
                <button
                  type="button"
                  onClick={handleCancelSos}
                  disabled={cancelling}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none disabled:opacity-50"
                >
                  <Ban className="h-3.5 w-3.5" />
                  {t.sosCancelBtn}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs font-medium text-slate-300">
                <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                <span>{t.sosCancelLocked}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => onInspectTimeline(latestSosReport.uuid)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs font-semibold text-cyan-300 hover:border-cyan-500/40 hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
            >
              Inspect Audit Timeline
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
