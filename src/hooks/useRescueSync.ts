import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { defaultResqDb } from '../db/resqDb';
import {
  connectivityMonitor,
  type ConnectivityState,
} from '../services/connectivity';
import { getOrCreateDeviceActorId } from '../services/incidentService';
import { SupabaseRemoteTransport } from '../services/supabaseClient';
import { SyncEngine, type SyncRunSummary } from '../services/syncEngine';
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

    return () => {
      active = false;
      unsubConn();
      reportsSub.unsubscribe();
      eventsSub.unsubscribe();
      relaySub.unsubscribe();
      voiceSub.unsubscribe();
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
