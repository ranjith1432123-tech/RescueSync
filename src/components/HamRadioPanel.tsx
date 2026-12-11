import {
  Activity,
  AlertTriangle,
  Antenna,
  Minus,
  Plus,
  Radio,
  RadioReceiver,
  Send,
  ShieldAlert,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ResqDatabase } from '../db/resqDb';
import { useI18n } from '../i18n/useI18n';
import {
  encodeMorse,
  formatAprsPacket,
  HAM_EMERGENCY_PRESETS,
  logHamMessage,
  playMorseAudio,
  simulateIncomingHamRx,
} from '../services/hamRadioService';
import type {
  HamBandId,
  HamMessage,
  HamModulation,
  HamPowerWatts,
  HamPriority,
} from '../types/hamRadio';
import type { IncidentReport } from '../types/incident';
import { useToast } from './ui/useToast';
import { VoiceTypingControl } from './VoiceTypingControl';

interface HamRadioPanelProps {
  db: ResqDatabase;
  deviceActorId: string;
  reports: IncidentReport[];
  hamMessages: HamMessage[];
}

const MODULATIONS: readonly HamModulation[] = ['FM', 'LSB', 'USB', 'CW', 'APRS'];
const POWER_LEVELS: readonly HamPowerWatts[] = [5, 25, 50];

const TRAFFIC_TEMPLATES = [
  {
    label: 'MAYDAY SOS',
    priority: 'MAYDAY' as HamPriority,
    text: 'MAYDAY MAYDAY SOS — Immediate life-threatening emergency, request rescue & medical dispatch.',
  },
  {
    label: 'Flood Level',
    priority: 'PRIORITY' as HamPriority,
    text: 'PRIORITY — Water rising rapidly, families moving to rooftop, boat rescue requested.',
  },
  {
    label: 'Road Blocked',
    priority: 'PRIORITY' as HamPriority,
    text: 'PRIORITY — Main access bridge blocked by debris/landslide; reroute rescue units.',
  },
  {
    label: 'Shelter Check-In',
    priority: 'ROUTINE' as HamPriority,
    text: 'ROUTINE — Relief camp operational with backup power and clean drinking water.',
  },
];

export function HamRadioPanel({
  db,
  deviceActorId,
  reports,
  hamMessages,
}: HamRadioPanelProps) {
  const { locale } = useI18n();
  const { pushToast } = useToast();

  const [callsign, setCallsign] = useState(`VU2${deviceActorId.replace(/[^A-Z0-9]/gi, '').slice(-4) || 'RESQ'}`);
  const [frequencyMhz, setFrequencyMhz] = useState(145.5);
  const [band, setBand] = useState<HamBandId>('2m');
  const [mode, setMode] = useState<HamModulation>('FM');
  const [powerWatts, setPowerWatts] = useState<HamPowerWatts>(25);
  const [squelch, setSquelch] = useState(4);
  const [priority, setPriority] = useState<HamPriority>('PRIORITY');
  const [messageText, setMessageText] = useState('');
  const [linkedIncidentUuid, setLinkedIncidentUuid] = useState<string>('');
  const [playingMorseId, setPlayingMorseId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const abortMorseRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortMorseRef.current?.abort();
    };
  }, []);

  const linkedIncident =
    reports.find((r) => r.uuid === linkedIncidentUuid) ?? null;

  const liveMorsePreview = encodeMorse(messageText || 'SOS');
  const liveAprsPreview = formatAprsPacket({
    callsign,
    lat: linkedIncident?.coordinates?.lat ?? null,
    lng: linkedIncident?.coordinates?.lng ?? null,
    comment: messageText || 'RESQ EMERGENCY BEACON',
  });

  const handleSelectPreset = (presetId: string) => {
    const preset = HAM_EMERGENCY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setFrequencyMhz(preset.frequencyMhz);
    setBand(preset.band);
    setMode(preset.mode);
  };

  const handleTransmit = async () => {
    if (!messageText.trim() || submitting) return;
    setSubmitting(true);
    try {
      const saved = await logHamMessage(db, {
        direction: 'TX',
        callsign,
        frequencyMhz,
        band,
        mode,
        priority,
        message: messageText,
        locale,
        powerWatts,
        linkedIncident,
        simulated: true,
      });
      setMessageText('');
      pushToast({
        title: `HAM ${saved.mode} transmitted (${saved.frequencyMhz} MHz)`,
        description: `Logged locally by ${saved.callsign} · Simulated RF / WebAudio bridge`,
        variant: saved.priority === 'MAYDAY' ? 'error' : 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Transmission failed',
        description: err instanceof Error ? err.message : String(err),
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleBroadcastIncident = async (report: IncidentReport) => {
    const summary = `${report.sosId ? `${report.sosId} ` : ''}${report.category.toUpperCase()} ${report.title} — ${report.description.slice(0, 70)}`;
    const saved = await logHamMessage(db, {
      direction: 'TX',
      callsign,
      frequencyMhz: 144.8,
      band: '2m',
      mode: 'APRS',
      priority: report.priority.level === 'HIGH' ? 'MAYDAY' : 'PRIORITY',
      message: summary,
      locale: report.reporterLocale,
      powerWatts: 50,
      linkedIncident: report,
      simulated: true,
    });
    pushToast({
      title: 'APRS Emergency Packet Encoded & Logged',
      description: saved.aprsPacket ?? saved.message,
      variant: 'info',
    });
  };

  const handlePlayMorse = async (id: string, textToEncode: string) => {
    if (playingMorseId === id) {
      abortMorseRef.current?.abort();
      setPlayingMorseId(null);
      return;
    }
    abortMorseRef.current?.abort();
    const controller = new AbortController();
    abortMorseRef.current = controller;
    setPlayingMorseId(id);
    const morse = encodeMorse(textToEncode || 'SOS');
    try {
      await playMorseAudio(morse, {
        frequencyHz: 720,
        wpm: 15,
        signal: controller.signal,
      });
    } finally {
      setPlayingMorseId((prev) => (prev === id ? null : prev));
    }
  };

  const handleSimulateRx = async () => {
    const rx = await simulateIncomingHamRx(db, {
      frequencyMhz,
      band,
      mode,
    });
    pushToast({
      title: `RX from ${rx.callsign} on ${rx.frequencyMhz} MHz`,
      description: rx.message,
      variant: rx.priority === 'MAYDAY' ? 'warning' : 'info',
    });
  };

  return (
    <div className="space-y-6 text-left">
      {/* Honest Simulator / Hardware Bridge Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-xs text-amber-100">
        <div className="flex items-center gap-2.5">
          <Antenna className="h-4 w-4 shrink-0 text-amber-300" />
          <span>
            <strong className="uppercase tracking-wide text-amber-200">
              DISASTER HAM RADIO TRANSCEIVER (OFFLINE CW / APRS SIMULATOR):
            </strong>{' '}
            Standard browsers cannot key external RF transmitters directly without a TNC/WebSerial
            interface. This module provides live WebAudio CW Morse beacons, APRS packet encoding,
            multilingual voice-to-radio logging, and local IndexedDB net logs.
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            void handleSimulateRx();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
        >
          <RadioReceiver className="h-3.5 w-3.5" />
          Simulate Incoming RX
        </button>
      </div>

      {/* VFO Transceiver Console & Composer */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Radio Rig & VFO Controls */}
        <section className="glass-panel-elevated rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">VFO &amp; Band Transceiver</h2>
              <p className="text-xs text-slate-400">ITU Emergency &amp; NVIS Amateur Bands</p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-300">
              <Waves className="h-3 w-3" />
              S9 +10dB
            </span>
          </div>

          {/* Digital Frequency Readout */}
          <div className="mt-4 rounded-2xl border border-cyan-500/35 bg-[#040914] p-4 shadow-inner">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span>BAND: {band.toUpperCase()}</span>
              <span>MODE: {mode}</span>
              <span>PWR: {powerWatts}W</span>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-mono text-3xl font-extrabold tracking-wider text-cyan-300 sm:text-4xl">
                {frequencyMhz.toFixed(3)}
              </span>
              <span className="font-mono text-sm font-bold text-slate-400">MHz</span>
            </div>

            {/* VFO Step Buttons */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFrequencyMhz((f) => Number(Math.max(1.8, f - 0.025).toFixed(3)))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-200 hover:border-cyan-400/50"
                >
                  <Minus className="h-3 w-3" /> 25k
                </button>
                <button
                  type="button"
                  onClick={() => setFrequencyMhz((f) => Number(Math.max(1.8, f - 0.005).toFixed(3)))}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-slate-200 hover:border-cyan-400/50"
                >
                  -5k
                </button>
                <button
                  type="button"
                  onClick={() => setFrequencyMhz((f) => Number((f + 0.005).toFixed(3)))}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-xs text-slate-200 hover:border-cyan-400/50"
                >
                  +5k
                </button>
                <button
                  type="button"
                  onClick={() => setFrequencyMhz((f) => Number((f + 0.025).toFixed(3)))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-200 hover:border-cyan-400/50"
                >
                  <Plus className="h-3 w-3" /> 25k
                </button>
              </div>
              <label className="flex items-center gap-2 font-mono text-[11px] text-slate-300">
                SQL {squelch}
                <input
                  type="range"
                  min={0}
                  max={9}
                  value={squelch}
                  onChange={(e) => setSquelch(Number(e.target.value))}
                  className="w-16 accent-cyan-400"
                />
              </label>
            </div>
          </div>

          {/* Preset Emergency Channels */}
          <div className="mt-4">
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Emergency Channel Presets
            </span>
            <div className="grid gap-2 sm:grid-cols-2">
              {HAM_EMERGENCY_PRESETS.map((preset) => {
                const active = Math.abs(frequencyMhz - preset.frequencyMhz) < 0.001;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      active
                        ? 'border-cyan-400 bg-cyan-500/15 text-white'
                        : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-xs font-bold">
                      <span className="text-cyan-300">{preset.frequencyMhz.toFixed(3)} MHz</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {preset.mode}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold">{preset.label}</div>
                    <div className="mt-0.5 line-clamp-1 text-[10px] text-slate-400">
                      {preset.purpose}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modulation & Power & CW SOS Beacon */}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">
                Modulation
              </span>
              <div className="flex flex-wrap gap-1">
                {MODULATIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-lg border px-2 py-1 font-mono text-xs font-bold ${
                      mode === m
                        ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-400">
                TX Power
              </span>
              <div className="flex gap-1.5">
                {POWER_LEVELS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setPowerWatts(w)}
                    className={`flex-1 rounded-lg border px-2 py-1 font-mono text-xs font-bold ${
                      powerWatts === w
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    {w}W
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Audible CW SOS Beacon */}
          <div className="mt-4 rounded-xl border border-rose-500/35 bg-rose-950/25 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-rose-200">
                  Audible CW Morse SOS Beacon
                </div>
                <div className="font-mono text-[11px] text-rose-300/90">
                  ... --- ... ({callsign})
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  void handlePlayMorse('sos-beacon', `SOS ${callsign}`);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  playingMorseId === 'sos-beacon'
                    ? 'border-rose-300 bg-rose-600 text-white'
                    : 'border-rose-400/50 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30'
                }`}
              >
                {playingMorseId === 'sos-beacon' ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5" />
                    Stop Beacon
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" />
                    Sound SOS CW
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Right: Traffic Composer + Multilingual Voice + APRS/Morse Encoder */}
        <section className="glass-panel rounded-2xl p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">
                Emergency Radio Traffic &amp; APRS Composer
              </h2>
              <p className="text-xs text-slate-400">
                Compose traffic by keyboard or multilingual voice typing; encodes APRS &amp; CW Morse
                automatically.
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-300">
              Station Callsign
              <input
                type="text"
                value={callsign}
                onChange={(e) => setCallsign(e.target.value.toUpperCase())}
                maxLength={10}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs font-bold uppercase text-cyan-200 focus:border-cyan-400 focus:outline-none"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Traffic Precedence
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as HamPriority)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="MAYDAY">MAYDAY (Life Threat)</option>
                <option value="PRIORITY">PRIORITY (Urgent)</option>
                <option value="ROUTINE">ROUTINE (Net Check-In)</option>
              </select>
            </label>

            <label className="block text-xs font-semibold text-slate-300">
              Link Incident GPS (Optional)
              <select
                value={linkedIncidentUuid}
                onChange={(e) => setLinkedIncidentUuid(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="">None (Free-text traffic)</option>
                {reports.map((r) => (
                  <option key={r.uuid} value={r.uuid}>
                    {r.sosId ? `${r.sosId} · ` : ''}
                    {r.title.slice(0, 36)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Quick Emergency Radio Templates */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {TRAFFIC_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setPriority(tpl.priority);
                  setMessageText(tpl.text);
                }}
                className="rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40 hover:text-cyan-200"
              >
                + {tpl.label}
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-2.5">
            <textarea
              rows={3}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Type or dictate emergency HAM traffic (location, headcount, hazards, needs)..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950/85 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />

            <VoiceTypingControl
              db={db}
              defaultLocale={locale}
              onAppendTranscript={(chunk) =>
                setMessageText((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk))
              }
            />
          </div>

          {/* Live APRS & Morse Preview */}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                APRS Packet Frame Preview
              </div>
              <div className="mt-1 break-all font-mono text-[11px] text-cyan-300">
                {liveAprsPreview}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  CW Morse Preview
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void handlePlayMorse('composer', messageText || 'SOS');
                  }}
                  className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 hover:text-amber-200"
                >
                  <Volume2 className="h-3 w-3" />
                  {playingMorseId === 'composer' ? 'Stop' : 'Play CW'}
                </button>
              </div>
              <div className="mt-1 line-clamp-2 font-mono text-[11px] text-amber-300">
                {liveMorsePreview || '... --- ...'}
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            {reports.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  const target = linkedIncident ?? reports[0];
                  if (target) void handleBroadcastIncident(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                Encode Latest SOS/Incident to APRS
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              disabled={!messageText.trim() || submitting}
              onClick={() => {
                void handleTransmit();
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              Transmit &amp; Log ({frequencyMhz.toFixed(3)} MHz)
            </button>
          </div>
        </section>
      </div>

      {/* Persistent HAM Radio Net Log */}
      <section className="glass-panel rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white">
              HAM Radio Net Traffic Log ({hamMessages.length})
            </h3>
            <p className="text-xs text-slate-400">
              Stored offline in IndexedDB with callsign, frequency, APRS frame, and CW Morse audio
              playback.
            </p>
          </div>
          <Radio className="h-4 w-4 text-cyan-400" />
        </div>

        {hamMessages.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-6 text-center text-xs text-slate-400">
            No HAM radio traffic logged yet. Transmit a message above or click &ldquo;Simulate
            Incoming RX&rdquo;.
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {hamMessages.map((msg) => (
              <div
                key={msg.id}
                className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                        msg.direction === 'TX'
                          ? 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                          : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                      }`}
                    >
                      {msg.direction}
                    </span>
                    <span className="font-mono text-xs font-bold text-white">
                      {msg.callsign}
                    </span>
                    <span className="font-mono text-[11px] text-cyan-300">
                      {msg.frequencyMhz.toFixed(3)} MHz ({msg.band} {msg.mode})
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                        msg.priority === 'MAYDAY'
                          ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                          : msg.priority === 'PRIORITY'
                            ? 'border-amber-500/45 bg-amber-500/15 text-amber-200'
                            : 'border-slate-700 bg-slate-800 text-slate-300'
                      }`}
                    >
                      {msg.priority === 'MAYDAY' ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <Activity className="h-3 w-3" />
                      )}
                      {msg.priority}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {msg.createdAt.slice(11, 19)}Z
                    </span>
                  </div>
                  <p className="text-sm text-slate-100">{msg.message}</p>
                  {msg.aprsPacket && (
                    <p className="break-all font-mono text-[11px] text-violet-300">
                      APRS: {msg.aprsPacket}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void handlePlayMorse(msg.id, msg.message.slice(0, 48));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:border-amber-400/40"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  {playingMorseId === msg.id ? 'Stop CW' : 'Play CW'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
