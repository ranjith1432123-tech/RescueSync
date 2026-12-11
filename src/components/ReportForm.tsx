import { CheckCircle2, MapPin, Save } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { ResqDatabase } from '../db/resqDb';
import { useI18n } from '../i18n/useI18n';
import {
  captureBrowserLocation,
  validateCoordinates,
} from '../services/geolocation';
import { createIncidentReport } from '../services/incidentService';
import { linkVoiceRecordingsToIncident } from '../services/voiceService';
import type { Coordinates, IncidentCategory } from '../types/incident';
import type { VoiceRecordingRecord } from '../types/voice';
import { useToast } from './ui/useToast';
import { VoiceTypingControl } from './VoiceTypingControl';

interface ReportFormProps {
  db: ResqDatabase;
  deviceActorId: string;
}

const CATEGORIES: readonly IncidentCategory[] = [
  'medical',
  'fire',
  'flood',
  'collapse',
  'trapped',
  'utility',
  'supply',
  'other',
];

export function ReportForm({ db, deviceActorId }: ReportFormProps) {
  const { locale, t } = useI18n();
  const { pushToast } = useToast();

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<IncidentCategory>('flood');
  const [description, setDescription] = useState('');
  const [voiceTargetField, setVoiceTargetField] = useState<'description' | 'title'>('description');
  const [pendingRecordingIds, setPendingRecordingIds] = useState<string[]>([]);
  const [affectedPeople, setAffectedPeople] = useState('1');
  const [affectedUnknown, setAffectedUnknown] = useState(false);
  const [lifeThreatening, setLifeThreatening] = useState(false);
  const [locationMode, setLocationMode] = useState<'none' | 'gps' | 'manual'>('none');
  const [gpsCoordinates, setGpsCoordinates] = useState<Coordinates | null>(null);
  const [manualLat, setManualLat] = useState('');
  const [manualLng, setManualLng] = useState('');
  const [locationNote, setLocationNote] = useState('');
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [capturingGps, setCapturingGps] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedReportUuid, setSavedReportUuid] = useState<string | null>(null);

  const handleCaptureGps = async () => {
    setCapturingGps(true);
    setGpsError(null);
    const result = await captureBrowserLocation();
    setCapturingGps(false);
    if (result.ok && result.coordinates) {
      setGpsCoordinates(result.coordinates);
      setLocationMode('gps');
      pushToast({
        title: 'GPS coordinates attached',
        description: `${result.coordinates.lat}, ${result.coordinates.lng}`,
        variant: 'success',
      });
    } else {
      setGpsError(result.error ?? t.sosLocationUnavailable);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSavedReportUuid(null);

    let parsedPeople: number | null = null;
    if (!affectedUnknown) {
      const n = Number(affectedPeople.trim());
      if (!Number.isInteger(n) || n < 1) {
        setFormError('Affected people must be a positive whole number or marked unknown.');
        return;
      }
      parsedPeople = n;
    }

    let coordinates: Coordinates | null = null;
    if (locationMode === 'gps') {
      coordinates = gpsCoordinates;
    } else if (locationMode === 'manual') {
      const lat = Number(manualLat.trim());
      const lng = Number(manualLng.trim());
      if (!manualLat.trim() || !manualLng.trim() || !validateCoordinates(lat, lng)) {
        setFormError('Manual latitude (-90..90) and longitude (-180..180) must be valid numbers.');
        return;
      }
      coordinates = {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        accuracyMeters: null,
        capturedAt: new Date().toISOString(),
        source: 'manual',
      };
    }

    setSubmitting(true);
    try {
      const created = await createIncidentReport(db, {
        isSos: false,
        category,
        title,
        description,
        affectedPeople: parsedPeople,
        lifeThreatening,
        coordinates,
        locationNote,
        reporterId: deviceActorId,
        reporterLocale: locale,
      });

      if (pendingRecordingIds.length > 0) {
        await linkVoiceRecordingsToIncident(db, pendingRecordingIds, created.uuid);
        setPendingRecordingIds([]);
      }

      setSavedReportUuid(created.uuid);
      setTitle('');
      setDescription('');
      setAffectedPeople('1');
      setAffectedUnknown(false);
      setLifeThreatening(false);
      setLocationNote('');
      setLocationMode('none');
      setGpsCoordinates(null);
      setManualLat('');
      setManualLng('');

      pushToast({
        title: 'Incident report saved offline',
        description: `Priority ${created.priority.level} · UUID ${created.uuid.slice(0, 8)}…`,
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setFormError(msg);
      pushToast({
        title: 'Validation error',
        description: msg,
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="glass-panel-elevated mx-auto max-w-3xl rounded-2xl p-6 text-left"
    >
      <h2 className="text-xl font-bold text-white">{t.formHeadline}</h2>
      <p className="mt-1 text-xs text-slate-400">{t.translatedUiNote}</p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t.formTitleLabel} *
          </span>
          <input
            type="text"
            required
            minLength={3}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.formTitlePlaceholder}
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t.formCategoryLabel}
          </span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as IncidentCategory)}
            className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat} className="bg-slate-900 text-white">
                {t.categories[cat]}
              </option>
            ))}
          </select>
        </label>

        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
            {t.formAffectedLabel}
          </span>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={1}
              step={1}
              disabled={affectedUnknown}
              value={affectedUnknown ? '' : affectedPeople}
              onChange={(e) => setAffectedPeople(e.target.value)}
              className="w-28 rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white focus:border-cyan-400 focus:outline-none disabled:opacity-40"
            />
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300">
              <input
                type="checkbox"
                checked={affectedUnknown}
                onChange={(e) => setAffectedUnknown(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 accent-cyan-400"
              />
              {t.formAffectedUnknown}
            </label>
          </div>
        </div>

        <div className="space-y-2.5 sm:col-span-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              {t.formDescriptionLabel} *
            </span>
            <textarea
              required
              minLength={10}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.formDescriptionPlaceholder}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
            <span>Dictate into:</span>
            <button
              type="button"
              onClick={() => setVoiceTargetField('title')}
              className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                voiceTargetField === 'title'
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              Summary Title
            </button>
            <button
              type="button"
              onClick={() => setVoiceTargetField('description')}
              className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                voiceTargetField === 'description'
                  ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-900 text-slate-400'
              }`}
            >
              Description
            </button>
            {pendingRecordingIds.length > 0 && (
              <span className="ml-auto font-medium text-emerald-300">
                {pendingRecordingIds.length} audio clip(s) attached
              </span>
            )}
          </div>

          <VoiceTypingControl
            db={db}
            defaultLocale={locale}
            onAppendTranscript={(chunk) => {
              if (voiceTargetField === 'title') {
                setTitle((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
              } else {
                setDescription((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
              }
            }}
            onVoiceRecordingSaved={(rec: VoiceRecordingRecord) =>
              setPendingRecordingIds((prev) => [...prev, rec.id])
            }
          />
        </div>

        <div className="sm:col-span-2">
          <label className="inline-flex items-center gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm font-semibold text-rose-200">
            <input
              type="checkbox"
              checked={lifeThreatening}
              onChange={(e) => setLifeThreatening(e.target.checked)}
              className="rounded border-rose-500 accent-rose-500"
            />
            {t.formLifeThreatening}
          </label>
        </div>

        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <MapPin className="h-4 w-4 text-cyan-400" />
              {t.formLocationLabel}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCaptureGps}
                disabled={capturingGps}
                className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
              >
                {capturingGps ? 'Locating...' : t.sosCaptureGpsBtn}
              </button>
              <button
                type="button"
                onClick={() =>
                  setLocationMode((prev) => (prev === 'manual' ? 'none' : 'manual'))
                }
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                  locationMode === 'manual'
                    ? 'border-violet-400/60 bg-violet-500/20 text-violet-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                }`}
              >
                Manual Coordinates
              </button>
            </div>
          </div>

          {gpsError && <p className="text-xs text-amber-300">{gpsError}</p>}

          {locationMode === 'gps' && gpsCoordinates && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 font-mono text-xs text-emerald-200">
              GPS Verified: {gpsCoordinates.lat}, {gpsCoordinates.lng} (±
              {gpsCoordinates.accuracyMeters ?? '?'}m)
            </div>
          )}

          {locationMode === 'manual' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                placeholder={`${t.formManualLat} (e.g. 12.9716)`}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <input
                type="text"
                value={manualLng}
                onChange={(e) => setManualLng(e.target.value)}
                placeholder={`${t.formManualLng} (e.g. 77.5946)`}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
          )}

          {locationMode === 'none' && (
            <p className="text-xs text-slate-400">{t.sosLocationUnavailable}</p>
          )}

          <input
            type="text"
            value={locationNote}
            onChange={(e) => setLocationNote(e.target.value)}
            placeholder={t.formLocationNotePlaceholder}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-200"
        >
          {formError}
        </div>
      )}

      {savedReportUuid && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3.5 py-2.5 text-xs font-medium text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            Saved locally to IndexedDB (UUID:{' '}
            <code className="font-mono text-emerald-100">{savedReportUuid}</code>) — queued
            as <strong>pending</strong>.
          </span>
        </div>
      )}

      <div className="mt-5 flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-cyan-400 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {submitting ? 'Saving...' : t.formSubmitBtn}
        </button>
      </div>
    </form>
  );
}
