export type ActivityEventType =
  | 'REPORT_CREATED'
  | 'SOS_GENERATED'
  | 'SOS_CANCELLED'
  | 'RELAY_RECEIVED'
  | 'SYNC_ATTEMPTED'
  | 'SYNC_FAILED'
  | 'SERVER_ACKNOWLEDGED'
  | 'PRIORITY_OVERRIDDEN'
  | 'VOLUNTEER_ASSIGNED'
  | 'TEAM_DISPATCHED'
  | 'RESCUE_STARTED'
  | 'INCIDENT_RESOLVED';

export type ActorRole = 'citizen' | 'system' | 'coordinator' | 'volunteer' | 'relay';

export interface ActivityEvent {
  id: string;
  incidentUuid: string;
  eventType: ActivityEventType;
  actorId: string;
  actorRole: ActorRole;
  timestamp: string;
  summary: string;
  metadata?: Record<string, string | number | boolean | null>;
}
