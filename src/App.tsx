import {
  Antenna,
  Bluetooth,
  FilePlus2,
  Headset,
  History,
  LayoutDashboard,
  LifeBuoy,
  ListChecks,
  Map as MapIcon,
  Radio,
} from 'lucide-react';
import { useState } from 'react';
import { ActivityTimeline } from './components/ActivityTimeline';
import { CommandCentre } from './components/CommandCentre';
import { ControlRoomPanel } from './components/ControlRoomPanel';
import { EmergencyMapPanel } from './components/EmergencyMapPanel';
import { HamRadioPanel } from './components/HamRadioPanel';
import { IncidentList } from './components/IncidentList';
import { ReportForm } from './components/ReportForm';
import { RescueMeshPanel } from './components/RescueMeshPanel';
import { SafetyGuidePanel } from './components/SafetyGuidePanel';
import { SosPanel } from './components/SosPanel';
import { StatusHeader } from './components/StatusHeader';
import { ToastProvider } from './components/ui/ToastProvider';
import { useToast } from './components/ui/useToast';
import { useRescueSync } from './hooks/useRescueSync';
import { I18nProvider } from './i18n/I18nContext';
import { useI18n } from './i18n/useI18n';

type ActiveTab =
  | 'command'
  | 'sos'
  | 'map'
  | 'control'
  | 'ham'
  | 'safety'
  | 'mesh'
  | 'report'
  | 'queue'
  | 'timeline';

function RescueSyncShell() {
  const { t } = useI18n();
  const { pushToast } = useToast();
  const {
    db,
    reports,
    events,
    relayPackets,
    voiceRecordings,
    hamMessages,
    rescueTeams,
    controlDirectives,
    mapMarkers,
    loading,
    deviceActorId,
    connectivity,
    supabaseConfigured,
    lastSyncSummary,
    isSyncRunning,
    triggerManualSync,
    toggleSimulatedOffline,
  } = useRescueSync();

  const [activeTab, setActiveTab] = useState<ActiveTab>('command');
  const [coordinatorMode, setCoordinatorMode] = useState(false);
  const [timelineIncidentUuid, setTimelineIncidentUuid] = useState<string | null>(null);

  const queuedCount = reports.filter(
    (r) => r.syncStatus !== 'sent' && r.cancelledAt === null,
  ).length;
  const latestSosReport = reports.find((r) => r.isSos) ?? null;

  const handleInspectTimeline = (uuid: string) => {
    setTimelineIncidentUuid(uuid);
    setActiveTab('timeline');
  };

  const handleSyncNow = async () => {
    const summary = await triggerManualSync();
    if (summary.skippedOffline) {
      pushToast({
        title: 'Sync skipped (offline)',
        description: 'Reports remain safely queued in IndexedDB.',
        variant: 'warning',
      });
    } else if (summary.failed > 0 && summary.sent === 0) {
      pushToast({
        title: `Sync failed for ${summary.failed} report(s)`,
        description: 'Exponential backoff scheduled automatically.',
        variant: 'error',
      });
    } else if (summary.sent > 0) {
      pushToast({
        title: `Synced ${summary.sent} report(s)`,
        description:
          summary.failed > 0
            ? `${summary.failed} failed and scheduled for retry.`
            : 'All queued reports acknowledged.',
        variant: 'success',
      });
    }
  };

  const handleToggleOffline = () => {
    const nextOffline = !connectivity.simulatedOffline;
    toggleSimulatedOffline();
    pushToast({
      title: nextOffline ? 'Simulated Offline enabled' : 'Simulated Offline disabled',
      description: nextOffline
        ? 'New reports will queue locally without transmitting.'
        : 'Connectivity restored; eligible reports will sync.',
      variant: nextOffline ? 'warning' : 'info',
    });
  };

  const navItems = [
    { id: 'command', label: t.commandTabLabel, shortLabel: 'Command', icon: LayoutDashboard },
    { id: 'sos', label: t.sosTabLabel, shortLabel: 'SOS', icon: Radio },
    { id: 'map', label: t.mapTabLabel, shortLabel: 'Map', icon: MapIcon },
    {
      id: 'control',
      label: `${t.controlRoomTabLabel} (${rescueTeams.length})`,
      shortLabel: 'Control',
      icon: Headset,
    },
    {
      id: 'ham',
      label: `${t.hamTabLabel} (${hamMessages.length})`,
      shortLabel: 'HAM',
      icon: Antenna,
    },
    { id: 'safety', label: t.safetyTabLabel, shortLabel: 'Safety', icon: LifeBuoy },
    {
      id: 'mesh',
      label: `${t.meshTabLabel} (${relayPackets.length})`,
      shortLabel: 'Mesh',
      icon: Bluetooth,
    },
    { id: 'report', label: t.reportTabLabel, shortLabel: 'Report', icon: FilePlus2 },
    {
      id: 'queue',
      label: `${t.queueTabLabel} (${reports.length})`,
      shortLabel: `Queue (${reports.length})`,
      icon: ListChecks,
    },
    {
      id: 'timeline',
      label: `${t.timelineTabLabel} (${events.length})`,
      shortLabel: 'Timeline',
      icon: History,
    },
  ] as const;

  return (
    <div className="min-h-screen pb-20 text-slate-100 sm:pb-8">
      <StatusHeader
        connectivity={connectivity}
        queuedCount={queuedCount}
        deviceActorId={deviceActorId}
        coordinatorMode={coordinatorMode}
        isSyncRunning={isSyncRunning}
        supabaseConfigured={supabaseConfigured}
        onToggleCoordinatorMode={() => {
          setCoordinatorMode((prev) => !prev);
          pushToast({
            title: !coordinatorMode
              ? 'Coordinator Mode enabled'
              : 'Coordinator Mode disabled',
            description: !coordinatorMode
              ? 'Priority overrides unlocked in Triage Queue.'
              : 'Standard volunteer view active.',
            variant: 'info',
          });
        }}
        onToggleSimulatedOffline={handleToggleOffline}
        onSyncNow={() => {
          void handleSyncNow();
        }}
      />

      {/* Desktop / Tablet Command Navigation */}
      <nav
        aria-label="Primary navigation"
        className="hidden border-b border-slate-800/80 bg-[#081022]/85 backdrop-blur-sm sm:block"
      >
        <div className="mx-auto flex max-w-7xl gap-1.5 overflow-x-auto px-4 py-2.5 sm:px-6">
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                  active
                    ? tab.id === 'sos'
                      ? 'border-rose-500/50 bg-rose-500/20 text-rose-100'
                      : tab.id === 'mesh'
                        ? 'border-violet-400/50 bg-violet-500/20 text-violet-100'
                        : tab.id === 'ham'
                          ? 'border-amber-400/50 bg-amber-500/20 text-amber-100'
                          : tab.id === 'control'
                            ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100'
                            : tab.id === 'safety'
                              ? 'border-rose-400/50 bg-rose-500/15 text-rose-100'
                              : 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200'
                    : 'border-transparent text-slate-400 hover:border-slate-700 hover:bg-slate-900/70 hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main View Canvas */}
      <main key={activeTab} className="animate-view-enter mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {activeTab === 'command' && (
          <CommandCentre
            reports={reports}
            events={events}
            relayPacketCount={relayPackets.length}
            hamMessageCount={hamMessages.length}
            rescueTeams={rescueTeams}
            loading={loading}
            connectivity={connectivity}
            supabaseConfigured={supabaseConfigured}
            lastSyncSummary={lastSyncSummary}
            isSyncRunning={isSyncRunning}
            onSyncNow={() => {
              void handleSyncNow();
            }}
            onToggleSimulatedOffline={handleToggleOffline}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onInspectTimeline={handleInspectTimeline}
          />
        )}

        {activeTab === 'sos' && (
          <SosPanel
            db={db}
            deviceActorId={deviceActorId}
            latestSosReport={latestSosReport}
            onInspectTimeline={handleInspectTimeline}
          />
        )}

        {activeTab === 'map' && (
          <EmergencyMapPanel
            db={db}
            reports={reports}
            rescueTeams={rescueTeams}
            mapMarkers={mapMarkers}
            onInspectTimeline={handleInspectTimeline}
            onGoToControlRoom={() => setActiveTab('control')}
          />
        )}

        {activeTab === 'control' && (
          <ControlRoomPanel
            db={db}
            deviceActorId={deviceActorId}
            reports={reports}
            rescueTeams={rescueTeams}
            directives={controlDirectives}
            onInspectTimeline={handleInspectTimeline}
          />
        )}

        {activeTab === 'ham' && (
          <HamRadioPanel
            db={db}
            deviceActorId={deviceActorId}
            reports={reports}
            hamMessages={hamMessages}
          />
        )}

        {activeTab === 'safety' && <SafetyGuidePanel reports={reports} />}

        {activeTab === 'mesh' && (
          <RescueMeshPanel
            db={db}
            reports={reports}
            relayPackets={relayPackets}
          />
        )}

        {activeTab === 'report' && (
          <ReportForm db={db} deviceActorId={deviceActorId} />
        )}

        {activeTab === 'queue' && (
          <IncidentList
            db={db}
            reports={reports}
            voiceRecordings={voiceRecordings}
            loading={loading}
            coordinatorMode={coordinatorMode}
            deviceActorId={deviceActorId}
            onInspectTimeline={handleInspectTimeline}
          />
        )}

        {activeTab === 'timeline' && (
          <ActivityTimeline
            events={events}
            reports={reports}
            selectedIncidentUuid={timelineIncidentUuid}
            onSelectIncidentUuid={setTimelineIncidentUuid}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex gap-1 overflow-x-auto border-t border-slate-800 bg-[#070d1b]/95 px-2 py-1.5 backdrop-blur-md sm:hidden"
      >
        {navItems.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex min-w-[58px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-lg px-1.5 py-1 text-[10px] font-semibold focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                active
                  ? tab.id === 'sos'
                    ? 'text-rose-400'
                    : tab.id === 'mesh'
                      ? 'text-violet-300'
                      : 'text-cyan-300'
                  : 'text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{tab.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <RescueSyncShell />
      </ToastProvider>
    </I18nProvider>
  );
}

export default App;
