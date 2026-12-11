import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  HeartPulse,
  LifeBuoy,
  PhoneCall,
  Search,
  ShieldAlert,
  Square,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  DISASTER_SAFETY_GUIDES,
  getGuidesForActiveCategories,
  searchSafetyGuides,
} from '../data/safetyPrecautions';
import { useI18n } from '../i18n/useI18n';
import { getSpeechLangTag, isSpeechSynthesisSupported, speakText } from '../services/voiceService';
import type { IncidentReport } from '../types/incident';
import type { DisasterGuideId } from '../types/safety';

interface SafetyGuidePanelProps {
  reports: IncidentReport[];
}

export function SafetyGuidePanel({ reports }: SafetyGuidePanelProps) {
  const { locale } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<DisasterGuideId>('flood');
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  const activeCategories = useMemo(
    () => reports.filter((r) => r.cancelledAt === null).map((r) => r.category),
    [reports],
  );

  const matchedGuides = useMemo(
    () => getGuidesForActiveCategories(activeCategories),
    [activeCategories],
  );

  const filteredGuides = useMemo(
    () => searchSafetyGuides(searchQuery),
    [searchQuery],
  );

  const selectedGuide =
    filteredGuides.find((g) => g.id === selectedId) ??
    filteredGuides[0] ??
    DISASTER_SAFETY_GUIDES[0];

  const ttsSupported = isSpeechSynthesisSupported();

  const handleReadAloud = () => {
    const text = [
      selectedGuide.title,
      'Immediate actions:',
      ...selectedGuide.immediate60Seconds,
      'Key dos:',
      ...selectedGuide.dos.slice(0, 2),
      'Critical do nots:',
      ...selectedGuide.donts.slice(0, 2),
    ].join('. ');
    speakText(text, getSpeechLangTag(locale));
  };

  const toggleCheck = (key: string) => {
    setCheckedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-6 text-left">
      {/* Active Disaster Context Banner */}
      {matchedGuides.length > 0 && (
        <section className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-200">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              Survival Precautions Matched to Your Active Incidents
            </div>
            <div className="flex flex-wrap gap-2">
              {matchedGuides.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedId(g.id)}
                  className={`rounded-lg border px-3 py-1 text-xs font-bold transition ${
                    selectedGuide.id === g.id
                      ? 'border-rose-300 bg-rose-500 text-white'
                      : 'border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                  }`}
                >
                  {g.title}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Search & Disaster Type Selector */}
      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="glass-panel rounded-2xl p-4 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white">Disaster Survival Guides</h2>
            <LifeBuoy className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-1 text-xs text-slate-400">
            100% offline-embedded life-saving protocols. Select a disaster below.
          </p>

          <label className="relative mt-3 block">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search flood, fire, gas, trapped..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </label>

          <div className="mt-3 space-y-1.5">
            {filteredGuides.map((guide) => {
              const active = selectedGuide.id === guide.id;
              return (
                <button
                  key={guide.id}
                  type="button"
                  onClick={() => setSelectedId(guide.id)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/15 text-white'
                      : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{guide.title}</span>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${
                        guide.riskLevel === 'CRITICAL'
                          ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                          : guide.riskLevel === 'EXTREME'
                            ? 'border-amber-500/45 bg-amber-500/15 text-amber-200'
                            : 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200'
                      }`}
                    >
                      {guide.riskLevel}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                    {guide.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Detailed Survival Protocol View */}
        <section className="glass-panel-elevated space-y-5 rounded-2xl p-5 sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                <AlertTriangle className="h-3 w-3" />
                {selectedGuide.riskLevel} SURVIVAL PROTOCOL
              </span>
              <h2 className="mt-2 text-xl font-extrabold text-white">
                {selectedGuide.title}
              </h2>
              <p className="text-xs text-slate-300">{selectedGuide.subtitle}</p>
            </div>

            {ttsSupported && (
              <button
                type="button"
                onClick={handleReadAloud}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
              >
                <Volume2 className="h-4 w-4" />
                Read Survival Steps Aloud
              </button>
            )}
          </div>

          {/* Immediate First 60 Seconds */}
          <div className="rounded-2xl border border-amber-500/40 bg-amber-950/25 p-4">
            <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-200">
              <AlertOctagon className="h-4 w-4 text-amber-400" />
              Immediate Actions (First 60 Seconds)
            </h3>
            <ol className="mt-2.5 space-y-2 text-xs text-amber-50">
              {selectedGuide.immediate60Seconds.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/25 font-mono text-[11px] font-bold text-amber-200">
                    {idx + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          {/* DOs and DON'Ts Grid */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-emerald-500/35 bg-emerald-950/20 p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Life-Saving DOs
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs text-slate-200">
                {selectedGuide.dos.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-rose-500/35 bg-rose-950/20 p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-300">
                <XCircle className="h-4 w-4" />
                Fatal Mistakes (DON&apos;Ts)
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs text-slate-200">
                {selectedGuide.donts.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* If Trapped + Survival Kit Checklist */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-cyan-300">
                <HeartPulse className="h-4 w-4" />
                If Trapped / Signalling Rescue
              </h3>
              <ul className="mt-2.5 space-y-2 text-xs text-slate-300">
                {selectedGuide.ifTrappedSteps.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-cyan-400">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-violet-300">
                Interactive Survival Kit Checklist
              </h3>
              <ul className="mt-2.5 space-y-1.5 text-xs">
                {selectedGuide.survivalKitChecklist.map((item, idx) => {
                  const key = `${selectedGuide.id}-${idx}`;
                  const checked = Boolean(checkedItems[key]);
                  return (
                    <li key={key}>
                      <button
                        type="button"
                        onClick={() => toggleCheck(key)}
                        className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                          checked
                            ? 'bg-emerald-950/40 text-emerald-200 line-through'
                            : 'text-slate-200 hover:bg-slate-900'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="h-4 w-4 shrink-0 text-emerald-400" />
                        ) : (
                          <Square className="h-4 w-4 shrink-0 text-slate-500" />
                        )}
                        <span>{item}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* Helplines Footer */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
              <PhoneCall className="h-3.5 w-3.5" />
              Emergency Numbers:
            </span>
            {selectedGuide.helplines.map((h) => (
              <span
                key={h}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-0.5 font-mono text-[11px] text-slate-200"
              >
                {h}
              </span>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
