import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { IncidentReport } from '../types/incident';
import type { ActivityEvent } from '../types/timeline';

export interface RemoteSyncResult {
  acknowledgedAt: string;
}

export interface RemoteTransport {
  isConfigured(): boolean;
  pushReport(report: IncidentReport, events: ActivityEvent[]): Promise<RemoteSyncResult>;
}

function getEnv(name: string): string {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  return env?.[name]?.trim() ?? '';
}

function looksLikeServiceRoleKey(token: string): boolean {
  if (!token) {
    return false;
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return false;
  }
  try {
    const payload = JSON.parse(atob(parts[1])) as { role?: string };
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient) {
    return cachedClient;
  }

  const url = getEnv('VITE_SUPABASE_URL');
  const anonKey = getEnv('VITE_SUPABASE_ANON_KEY');

  if (!url || !anonKey) {
    return null;
  }

  if (looksLikeServiceRoleKey(anonKey)) {
    throw new Error(
      'Security violation: Supabase service_role key must never be used in frontend code.',
    );
  }

  cachedClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return cachedClient;
}

export class SupabaseRemoteTransport implements RemoteTransport {
  isConfigured(): boolean {
    return Boolean(getEnv('VITE_SUPABASE_URL') && getEnv('VITE_SUPABASE_ANON_KEY'));
  }

  async pushReport(
    report: IncidentReport,
    events: ActivityEvent[],
  ): Promise<RemoteSyncResult> {
    const client = getSupabaseClient();
    if (!client) {
      throw new Error(
        'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable cloud sync.',
      );
    }

    const acknowledgedAt = new Date().toISOString();

    const { error: reportError } = await client.from('incident_reports').upsert(
      {
        uuid: report.uuid,
        sos_id: report.sosId,
        is_sos: report.isSos,
        category: report.category,
        title: report.title,
        description: report.description,
        affected_people: report.affectedPeople,
        life_threatening: report.lifeThreatening,
        coordinates: report.coordinates,
        location_status: report.locationStatus,
        location_note: report.locationNote,
        reporter_id: report.reporterId,
        reporter_locale: report.reporterLocale,
        created_at: report.createdAt,
        updated_at: report.updatedAt,
        cancelled_at: report.cancelledAt,
        cancellation_reason: report.cancellationReason,
        priority: report.priority,
        server_acknowledged_at: acknowledgedAt,
      },
      { onConflict: 'uuid' },
    );

    if (reportError) {
      throw new Error(`Supabase report upsert failed: ${reportError.message}`);
    }

    if (events.length > 0) {
      const { error: eventsError } = await client
        .from('incident_activity_events')
        .upsert(
          events.map((ev) => ({
            id: ev.id,
            incident_uuid: ev.incidentUuid,
            event_type: ev.eventType,
            actor_id: ev.actorId,
            actor_role: ev.actorRole,
            timestamp: ev.timestamp,
            summary: ev.summary,
            metadata: ev.metadata ?? null,
          })),
          { onConflict: 'id' },
        );

      if (eventsError) {
        throw new Error(`Supabase timeline upsert failed: ${eventsError.message}`);
      }
    }

    return { acknowledgedAt };
  }
}
