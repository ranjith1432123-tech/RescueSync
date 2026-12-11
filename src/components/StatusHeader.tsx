import {
  Activity,
  Languages,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useI18n } from '../i18n/useI18n';
import type { ConnectivityState } from '../services/connectivity';
import { SUPPORTED_LOCALES, type SupportedLocale } from '../types/i18n';

interface StatusHeaderProps {
  connectivity: ConnectivityState;
  queuedCount: number;
  deviceActorId: string;
  coordinatorMode: boolean;
  isSyncRunning: boolean;
  supabaseConfigured: boolean;
  onToggleCoordinatorMode: () => void;
  onToggleSimulatedOffline: () => void;
  onSyncNow: () => void;
}

export function StatusHeader({
  connectivity,
  queuedCount,
  deviceActorId,
  coordinatorMode,
  isSyncRunning,
  supabaseConfigured,
  onToggleCoordinatorMode,
  onToggleSimulatedOffline,
  onSyncNow,
}: StatusHeaderProps) {
  const { locale, setLocale, t } = useI18n();

  const statusBadge = connectivity.simulatedOffline ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      {t.simulatedOfflineLabel}
    </span>
  ) : connectivity.effectiveOnline ? (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
      <Wifi className="h-3.5 w-3.5 text-emerald-400" />
      {t.onlineLabel}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-xs font-semibold text-rose-200">
      <WifiOff className="h-3.5 w-3.5 text-rose-400" />
      {t.offlineLabel}
    </span>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#070d1b]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/30 bg-gradient-to-br from-rose-600/90 to-rose-700 text-white shadow-lg shadow-rose-950/50">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="text-left">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-base font-bold tracking-tight text-white sm:text-lg">
                {t.appName}
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-cyan-300">
                <Activity className="h-3 w-3" />
                {deviceActorId}
              </span>
              {statusBadge}
            </div>
            <p className="text-xs text-slate-400">{t.appSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 text-xs font-semibold text-slate-300">
            {t.pendingCountLabel}:{' '}
            <span className="font-mono text-cyan-300">{queuedCount}</span>
          </span>

          <button
            type="button"
            onClick={onSyncNow}
            disabled={isSyncRunning || !connectivity.effectiveOnline || queuedCount === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncRunning ? 'animate-spin' : ''}`} />
            {t.syncNowBtn}
          </button>

          <button
            type="button"
            onClick={onToggleSimulatedOffline}
            aria-pressed={connectivity.simulatedOffline}
            className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
              connectivity.simulatedOffline
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-600 hover:text-white'
            }`}
          >
            {connectivity.simulatedOffline ? t.resumeOnlineBtn : t.simulateOfflineBtn}
          </button>

          <button
            type="button"
            onClick={onToggleCoordinatorMode}
            aria-pressed={coordinatorMode}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
              coordinatorMode
                ? 'border-violet-400/60 bg-violet-500/20 text-violet-200 hover:bg-violet-500/30'
                : 'border-slate-700 bg-slate-900/80 text-slate-300 hover:border-slate-600 hover:text-white'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {t.coordinatorModeLabel}
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-slate-300 focus-within:ring-2 focus-within:ring-cyan-400">
            <Languages className="h-3.5 w-3.5 text-cyan-400" />
            <span className="sr-only">{t.languageLabel}</span>
            <select
              aria-label={t.languageLabel}
              value={locale}
              onChange={(e) => setLocale(e.target.value as SupportedLocale)}
              className="bg-transparent text-xs font-semibold text-slate-100 focus:outline-none"
            >
              {SUPPORTED_LOCALES.map((opt) => (
                <option key={opt.code} value={opt.code} className="bg-slate-900 text-slate-100">
                  {opt.nativeName} ({opt.englishName})
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {!supabaseConfigured && (
        <div className="border-t border-amber-500/25 bg-amber-950/40 px-4 py-1.5 text-left text-xs text-amber-200/90 sm:px-6">
          <div className="mx-auto max-w-7xl">
            Cloud endpoint unconfigured (<code className="text-amber-100">VITE_SUPABASE_URL</code> /{' '}
            <code className="text-amber-100">VITE_SUPABASE_ANON_KEY</code>). Local IndexedDB
            persistence is active; sync attempts report honest configuration errors instead of fake
            successes.
          </div>
        </div>
      )}
    </header>
  );
}
