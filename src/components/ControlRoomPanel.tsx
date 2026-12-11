import {
  CheckCircle2,
  Clock,
  Headset,
  Megaphone,
  Navigation,
  PhoneCall,
  Plus,
  Radio,
  ShieldCheck,
  Siren,
  Truck,
  Users,
  Volume2,
  Wrench,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { ResqDatabase } from '../db/resqDb';
import { useI18n } from '../i18n/useI18n';
import {
  createRescueTeam,
  dispatchTeamToIncident,
  issueControlDirective,
  transitionRescueTeamStatus,
} from '../services/controlRoomService';
import { getSpeechLangTag, speakText } from '../services/voiceService';
import type {
  ControlRoomDirective,
  RescueTeam,
  RescueTeamSpecialty,
  RescueTeamStatus,
} from '../types/controlRoom';
import type { IncidentReport } from '../types/incident';
import { useToast } from './ui/useToast';
import { VoiceTypingControl } from './VoiceTypingControl';

interface ControlRoomPanelProps {
  db: ResqDatabase;
  deviceActorId: string;
  reports: IncidentReport[];
  rescueTeams: RescueTeam[];
  directives: ControlRoomDirective[];
  onInspectTimeline: (uuid: string) => void;
}

const STATUS_BADGE: Record<
  RescueTeamStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  available: {
    label: 'AVAILABLE',
    badgeClass: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200',
    dotClass: 'bg-emerald-400',
  },
  on_the_way: {
    label: 'ON THE WAY',
    badgeClass: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
    dotClass: 'bg-amber-400',
  },
  busy: {
    label: 'BUSY (ON SCENE)',
    badgeClass: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
    dotClass: 'bg-rose-400',
  },
  offline: {
    label: 'OFFLINE / STANDBY',
    badgeClass: 'border-slate-600 bg-slate-800 text-slate-300',
    dotClass: 'bg-slate-500',
  },
};

const EMERGENCY_HELPLINES = [
  { label: 'National Emergency', number: '112' },
  { label: 'Ambulance / Medical', number: '108' },
  { label: 'Fire & Rescue', number: '101' },
  { label: 'Disaster Control Room', number: '1070 / 1077' },
  { label: 'NDRF Helpline', number: '011-24363260' },
] as const;

export function ControlRoomPanel({
  db,
  deviceActorId,
  reports,
  rescueTeams,
  directives,
  onInspectTimeline,
}: ControlRoomPanelProps) {
  const { locale } = useI18n();
  const { pushToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<'all' | RescueTeamStatus>('all');
  const [dispatchTeamId, setDispatchTeamId] = useState<string>('');
  const [dispatchIncidentUuid, setDispatchIncidentUuid] = useState<string>('');
  const [dispatchEta, setDispatchEta] = useState('10');

  // Directive composer
  const [directiveSeverity, setDirectiveSeverity] = useState<
    'critical' | 'urgent' | 'advisory'
  >('urgent');
  const [directiveSector, setDirectiveSector] = useState('ALL SECTORS');
  const [directiveText, setDirectiveText] = useState('');

  // Add new rescue team drawer
  const [showAddTeam, setShowAddTeam] = useState(false);
  const [newCallsign, setNewCallsign] = useState('');
  const [newTeamName, setNewTeamName] = useState('');
  const [newSpecialty, setNewSpecialty] = useState<RescueTeamSpecialty>('medical');
  const [newPersonnel, setNewPersonnel] = useState('4');
  const [newEquipment, setNewEquipment] = useState('');
  const [newBase, setNewBase] = useState('');

  const activeIncidents = reports.filter((r) => r.cancelledAt === null);
  const availableTeams = rescueTeams.filter((t) => t.status === 'available');
  const onWayTeams = rescueTeams.filter((t) => t.status === 'on_the_way');
  const busyTeams = rescueTeams.filter((t) => t.status === 'busy');

  const filteredTeams = rescueTeams.filter((t) =>
    statusFilter === 'all' ? true : t.status === statusFilter,
  );

  const selectedTeamId = dispatchTeamId || availableTeams[0]?.id || '';
  const selectedIncidentUuid = dispatchIncidentUuid || activeIncidents[0]?.uuid || '';

  const handleDispatch = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTeamId || !selectedIncidentUuid) return;
    try {
      const updated = await dispatchTeamToIncident(db, {
        teamId: selectedTeamId,
        incidentUuid: selectedIncidentUuid,
        etaMinutes: Number(dispatchEta) || 10,
        actorId: `EOC-${deviceActorId}`,
      });
      pushToast({
        title: `Dispatched ${updated.callsign} (ON THE WAY)`,
        description: `ETA ${updated.etaMinutes} min · Logged to incident audit timeline`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Dispatch failed',
        description: err instanceof Error ? err.message : String(err),
        variant: 'error',
      });
    }
  };

  const handleTransition = async (
    team: RescueTeam,
    nextStatus: RescueTeamStatus,
    markResolved = false,
  ) => {
    const updated = await transitionRescueTeamStatus(db, {
      teamId: team.id,
      nextStatus,
      actorId: `EOC-${deviceActorId}`,
      markIncidentResolved: markResolved,
    });
    pushToast({
      title: `${updated.callsign} is now ${STATUS_BADGE[updated.status].label}`,
      variant: nextStatus === 'available' ? 'success' : 'info',
    });
  };

  const handleIssueDirective = async (e: FormEvent) => {
    e.preventDefault();
    if (!directiveText.trim()) return;
    const saved = await issueControlDirective(db, {
      issuedBy: `EOC-${deviceActorId}`,
      severity: directiveSeverity,
      sector: directiveSector,
      message: directiveText,
    });
    setDirectiveText('');
    pushToast({
      title: `Control Room ${saved.severity.toUpperCase()} broadcast issued`,
      description: saved.sector,
      variant: saved.severity === 'critical' ? 'error' : 'info',
    });
  };

  const handleCreateTeam = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const created = await createRescueTeam(db, {
        callsign: newCallsign,
        name: newTeamName,
        specialty: newSpecialty,
        personnelCount: Number(newPersonnel) || 4,
        equipmentSummary: newEquipment,
        baseLocation: newBase,
        lat: 12.9716 + (Math.random() - 0.5) * 0.02,
        lng: 77.5946 + (Math.random() - 0.5) * 0.02,
        radioFrequencyMhz: 145.5,
        leadContact: deviceActorId,
      });
      setNewCallsign('');
      setNewTeamName('');
      setNewEquipment('');
      setNewBase('');
      setShowAddTeam(false);
      pushToast({
        title: `Rescue unit ${created.callsign} registered as AVAILABLE`,
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Unable to add rescue unit',
        description: err instanceof Error ? err.message : String(err),
        variant: 'error',
      });
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Control Room Header & Readiness KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-panel rounded-2xl border-emerald-500/35 p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>Available Teams</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-emerald-300">
            {availableTeams.length}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">Ready for immediate dispatch</p>
        </div>

        <div className="glass-panel rounded-2xl border-amber-500/35 p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>On The Way</span>
            <Navigation className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-amber-300">
            {onWayTeams.length}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">En route to disaster scenes</p>
        </div>

        <div className="glass-panel rounded-2xl border-rose-500/35 p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>Busy (On Scene)</span>
            <Siren className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-rose-300">
            {busyTeams.length}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">Actively engaged in rescue</p>
        </div>

        <div className="glass-panel rounded-2xl border-cyan-500/35 p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400">
            <span>Control Room Active Incidents</span>
            <Headset className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-3xl font-extrabold text-cyan-300">
            {activeIncidents.length}
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {rescueTeams.reduce((acc, t) => acc + t.personnelCount, 0)} total responders
          </p>
        </div>
      </section>

      {/* Emergency Dispatch Console + Helplines */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass-panel-elevated rounded-2xl p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">
                Control Room Dispatch Desk
              </h2>
              <p className="text-xs text-slate-400">
                Assign an AVAILABLE rescue team to an active incident or SOS; updates status to ON
                THE WAY and records an immutable audit event.
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-cyan-400" />
          </div>

          <form onSubmit={handleDispatch} className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-300">
              Select Available Unit
              <select
                value={selectedTeamId}
                onChange={(e) => setDispatchTeamId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              >
                {availableTeams.length === 0 ? (
                  <option value="">No teams available</option>
                ) : (
                  availableTeams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.callsign} · {team.specialty.toUpperCase()} ({team.personnelCount}p)
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Target Incident / SOS
              <select
                value={selectedIncidentUuid}
                onChange={(e) => setDispatchIncidentUuid(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              >
                {activeIncidents.length === 0 ? (
                  <option value="">No active incidents queued</option>
                ) : (
                  activeIncidents.map((inc) => (
                    <option key={inc.uuid} value={inc.uuid}>
                      {inc.sosId ? `${inc.sosId} · ` : ''}
                      {inc.priority.level} · {inc.title.slice(0, 32)}
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Estimated ETA (min)
              <input
                type="number"
                min={1}
                max={240}
                value={dispatchEta}
                onChange={(e) => setDispatchEta(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </label>

            <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-slate-400">
                {activeIncidents.length === 0
                  ? 'Submit an SOS or Incident Report first to dispatch a unit.'
                  : `${availableTeams.length} unit(s) ready for dispatch`}
              </span>
              <button
                type="submit"
                disabled={!selectedTeamId || !selectedIncidentUuid}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-40"
              >
                <Truck className="h-3.5 w-3.5" />
                Dispatch Rescue Team
              </button>
            </div>
          </form>
        </section>

        {/* Official Emergency Control Room Helplines */}
        <section className="glass-panel rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Control Room Hotlines</h2>
            <PhoneCall className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Offline-cached regional &amp; national emergency command contacts.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {EMERGENCY_HELPLINES.map((line) => (
              <div
                key={line.label}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2"
              >
                <span className="text-xs font-medium text-slate-300">{line.label}</span>
                <span className="font-mono text-xs font-bold text-emerald-300">
                  {line.number}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Rescue Team Status Roster (Available / On the Way / Busy) */}
      <section className="glass-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Rescue Teams Roster ({filteredTeams.length})
            </h2>
            <p className="text-xs text-slate-400">
              Live status tracking: Available, On the Way, Busy (On Scene), and Standby.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'available', 'on_the_way', 'busy', 'offline'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold uppercase ${
                  statusFilter === st
                    ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                {st === 'all' ? 'All' : st.replace('_', ' ')}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setShowAddTeam((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Rescue Unit
            </button>
          </div>
        </div>

        {showAddTeam && (
          <form
            onSubmit={handleCreateTeam}
            className="mt-4 grid gap-3 rounded-xl border border-slate-700 bg-slate-950/70 p-4 sm:grid-cols-3"
          >
            <input
              type="text"
              required
              placeholder="Callsign (e.g. DELTA-7)"
              value={newCallsign}
              onChange={(e) => setNewCallsign(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-white"
            />
            <input
              type="text"
              required
              placeholder="Unit Name (e.g. Boat Rescue Squad)"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
            <select
              value={newSpecialty}
              onChange={(e) => setNewSpecialty(e.target.value as RescueTeamSpecialty)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            >
              <option value="medical">Medical / ALS</option>
              <option value="flood">Flood / Swift-Water</option>
              <option value="collapse">Collapse / USAR</option>
              <option value="fire">Fire / Hazmat</option>
              <option value="supply">Supply / Drone</option>
              <option value="comms">HAM / Comms Relay</option>
            </select>
            <input
              type="number"
              min={1}
              placeholder="Personnel count"
              value={newPersonnel}
              onChange={(e) => setNewPersonnel(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              placeholder="Equipment summary"
              value={newEquipment}
              onChange={(e) => setNewEquipment(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Base location"
                value={newBase}
                onChange={(e) => setNewBase(e.target.value)}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
              />
              <button
                type="submit"
                className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950"
              >
                Save
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTeams.map((team) => {
            const meta = STATUS_BADGE[team.status];
            const linkedIncident = team.assignedIncidentUuid
              ? reports.find((r) => r.uuid === team.assignedIncidentUuid) ?? null
              : null;

            return (
              <article
                key={team.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-950/65 p-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-extrabold text-cyan-300">
                      {team.callsign}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                      {meta.label}
                    </span>
                  </div>

                  <h3 className="text-sm font-bold text-white">{team.name}</h3>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3 w-3 text-cyan-400" />
                      {team.personnelCount} personnel
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Radio className="h-3 w-3 text-amber-400" />
                      {team.radioFrequencyMhz.toFixed(3)} MHz
                    </span>
                    <span className="uppercase text-slate-300">{team.specialty}</span>
                  </div>

                  <p className="flex items-start gap-1.5 text-xs text-slate-300">
                    <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <span>{team.equipmentSummary}</span>
                  </p>

                  <div className="text-[11px] text-slate-400">
                    Base: {team.baseLocation} · Lead: {team.leadContact}
                  </div>

                  {team.etaMinutes !== null && team.status === 'on_the_way' && (
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 font-mono text-xs font-bold text-amber-200">
                      <Clock className="h-3.5 w-3.5" />
                      ETA: {team.etaMinutes} min
                    </div>
                  )}

                  {linkedIncident && (
                    <button
                      type="button"
                      onClick={() => onInspectTimeline(linkedIncident.uuid)}
                      className="block w-full rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-2.5 py-1.5 text-left text-xs text-cyan-200 hover:border-cyan-400/50"
                    >
                      Assigned: {linkedIncident.sosId ? `${linkedIncident.sosId} · ` : ''}
                      {linkedIncident.title}
                    </button>
                  )}
                </div>

                {/* Quick Team Status Transitions */}
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-3">
                  {team.status !== 'available' && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleTransition(team, 'available', Boolean(team.assignedIncidentUuid));
                      }}
                      className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      Mark Available
                    </button>
                  )}
                  {team.status !== 'on_the_way' && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleTransition(team, 'on_the_way');
                      }}
                      className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                    >
                      On The Way
                    </button>
                  )}
                  {team.status !== 'busy' && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleTransition(team, 'busy');
                      }}
                      className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
                    >
                      Mark Busy
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Control Room Broadcast Directives */}
      <section className="glass-panel rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">
              Control Room Directives &amp; Sector Advisories ({directives.length})
            </h2>
            <p className="text-xs text-slate-400">
              Issue official shelter, evacuation, or road closure advisories using text or
              multilingual voice typing.
            </p>
          </div>
          <Megaphone className="h-4 w-4 text-amber-400" />
        </div>

        <form onSubmit={handleIssueDirective} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={directiveSeverity}
              onChange={(e) =>
                setDirectiveSeverity(e.target.value as 'critical' | 'urgent' | 'advisory')
              }
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white"
            >
              <option value="critical">CRITICAL (Evacuate / Life Safety)</option>
              <option value="urgent">URGENT (Rescue Ops)</option>
              <option value="advisory">ADVISORY (Shelter / Supply)</option>
            </select>
            <input
              type="text"
              value={directiveSector}
              onChange={(e) => setDirectiveSector(e.target.value)}
              placeholder="Target Sector (e.g. Ward 4 / Riverbank)"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-2"
            />
          </div>

          <textarea
            rows={2}
            value={directiveText}
            onChange={(e) => setDirectiveText(e.target.value)}
            placeholder="Broadcast directive to field units & citizens..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500"
          />

          <VoiceTypingControl
            db={db}
            defaultLocale={locale}
            showQuickPhrases={false}
            onAppendTranscript={(chunk) =>
              setDirectiveText((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk))
            }
          />

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!directiveText.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40"
            >
              <Megaphone className="h-3.5 w-3.5" />
              Broadcast Control Room Directive
            </button>
          </div>
        </form>

        {directives.length > 0 && (
          <div className="mt-4 space-y-2">
            {directives.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        d.severity === 'critical'
                          ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                          : d.severity === 'urgent'
                            ? 'border-amber-500/45 bg-amber-500/15 text-amber-200'
                            : 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200'
                      }`}
                    >
                      {d.severity}
                    </span>
                    <span className="font-mono text-xs font-bold text-white">{d.sector}</span>
                    <span className="font-mono text-[10px] text-slate-400">
                      by {d.issuedBy} · {d.createdAt.slice(11, 19)}Z
                    </span>
                  </div>
                  <p className="text-xs text-slate-200">{d.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => speakText(d.message, getSpeechLangTag(locale))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-cyan-300 hover:border-cyan-400/40"
                >
                  <Volume2 className="h-3 w-3" />
                  Read Aloud
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
