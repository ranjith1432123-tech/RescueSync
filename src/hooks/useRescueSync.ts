import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { defaultResqDb } from '../db/resqDb';
import {
  connectivityMonitor,
  type ConnectivityState,
} from '../services/connectivity';
import { ensureSeededRescueTeams } from '../services/controlRoomService';
import { getOrCreateDeviceActorId } from '../services/incidentService';
import { ensureSeededMapMarkers } from '../services/mapService';
import { SupabaseRemoteTransport } from '../services/supabaseClient';
import { SyncEngine, type SyncRunSummary } from '../services/syncEngine';
import type {
  ControlRoomDirective,
  MapMarker,
  RescueTeam,
} from '../types/controlRoom';
import type { HamMessage } from '../types/hamRadio';
import type { IncidentReport } from '../types/incident';
import type { RelayPacket } from '../types/relay';
import type { ActivityEvent } from '../types/timeline';
import type { VoiceRecordingRecord } from '../types/voice';

const remoteTransport = new SupabaseRemoteTransport();
const sharedSyncEngine = new SyncEngine(
  defaultResqDb,
  remoteTransport,
  connectivityMonitor,
);

export function useRescueSync() {
  const [reports, setReports] = useState<IncidentReport[]>([]);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [relayPackets, setRelayPackets] = useState<RelayPacket[]>([]);
  const [voiceRecordings, setVoiceRecordings] = useState<VoiceRecordingRecord[]>([]);
  const [hamMessages, setHamMessages] = useState<HamMessage[]>([]);
  const [rescueTeams, setRescueTeams] = useState<RescueTeam[]>([]);
  const [controlDirectives, setControlDirectives] = useState<ControlRoomDirective[]>([]);
  const [mapMarkers, setMapMarkers] = useState<MapMarker[]>([]);
  const [loading, setLoading] = useState(true);
  const [deviceActorId, setDeviceActorId] = useState<string>('DEV-LOCAL');
  const [connectivity, setConnectivity] = useState<ConnectivityState>(
    connectivityMonitor.getState(),
  );
  const [lastSyncSummary, setLastSyncSummary] = useState<SyncRunSummary | null>(null);
  const [isSyncRunning, setIsSyncRunning] = useState(false);

  useEffect(() => {
    let active = true;
    void getOrCreateDeviceActorId(defaultResqDb).then((id) => {
      if (active) {
        setDeviceActorId(id);
      }
    });
    void ensureSeededRescueTeams(defaultResqDb);
    void ensureSeededMapMarkers(defaultResqDb);

    sharedSyncEngine.startAutoSync(5000);
    const unsubConn = connectivityMonitor.subscribe((state) => {
      if (active) {
        setConnectivity(state);
      }
    });

    const reportsSub = liveQuery(() =>
      defaultResqDb.reports.orderBy('createdAt').reverse().toArray(),
    ).subscribe({
      next: (rows) => {
        if (active) {
          setReports(rows);
          setLoading(false);
        }
      },
    });

    const eventsSub = liveQuery(() =>
      defaultResqDb.activityEvents.orderBy('timestamp').reverse().toArray(),
    ).subscribe({
      next: (rows) => {
        if (active) {
          setEvents(rows);
        }
      },
    });

    const relaySub = liveQuery(() =>
      defaultResqDb.relayPackets.orderBy('createdAt').reverse().toArray(),
    ).subscribe({
      next: (rows) => {
        if (active) {
          setRelayPackets(rows);
        }
      },
    });

    const voiceSub = liveQuery(() =>
      defaultResqDb.voiceRecordings.orderBy('createdAt').reverse().toArray(),
    ).subscribe({
      next: (rows) => {
        if (active) {
          setVoiceRecordings(rows);
        }
      },
    });

    const hamSub = liveQuery(() =>
      defaultResqDb.hamMessages.orderBy('createdAt').reverse().toArray(),
    ).subscribe({
      next: (rows) => {
        if (active) {
          setHamMessages(rows);
        }
      },
    });

    const teamsSub = liveQuery(() =>
      defaultResqDb.rescueTeams.toArray(),
    ).subscribe({
      next: (rows) => {
        if (active) {
          setRescueTeams(rows);
        }
      },
    });

    const directivesSub = liveQuery(() =>
      defaultResqDb.controlDirectives.orderBy('createdAt').reverse().toArray(),
    ).subscribe({
      next: (rows) => {
        if (active) {
          setControlDirectives(rows);
        }
      },
    });

    const markersSub = liveQuery(() =>
      defaultResqDb.mapMarkers.toArray(),
    ).subscribe({
      next: (rows) => {
        if (active) {
          setMapMarkers(rows);
        }
      },
    });

    return () => {
      active = false;
      unsubConn();
      reportsSub.unsubscribe();
      eventsSub.unsubscribe();
      relaySub.unsubscribe();
      voiceSub.unsubscribe();
      hamSub.unsubscribe();
      teamsSub.unsubscribe();
      directivesSub.unsubscribe();
      markersSub.unsubscribe();
      sharedSyncEngine.stopAutoSync();
    };
  }, []);

  const triggerManualSync = async () => {
    setIsSyncRunning(true);
    try {
      const summary = await sharedSyncEngine.syncDueReports({ force: true });
      setLastSyncSummary(summary);
      return summary;
    } finally {
      setIsSyncRunning(false);
    }
  };

  const toggleSimulatedOffline = () => {
    const current = connectivityMonitor.getState();
    connectivityMonitor.setSimulatedOffline(!current.simulatedOffline);
  };

  return {
    db: defaultResqDb,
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
    supabaseConfigured: remoteTransport.isConfigured(),
    lastSyncSummary,
    isSyncRunning,
    triggerManualSync,
    toggleSimulatedOffline,
  };
}
