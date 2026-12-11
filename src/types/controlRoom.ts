import type { IncidentCategory } from './incident';

export type RescueTeamStatus = 'available' | 'on_the_way' | 'busy' | 'offline';

export type RescueTeamSpecialty =
  | 'medical'
  | 'flood'
  | 'fire'
  | 'collapse'
  | 'supply'
  | 'comms';

export interface RescueTeam {
  id: string;
  callsign: string;
  name: string;
  specialty: RescueTeamSpecialty;
  status: RescueTeamStatus;
  personnelCount: number;
  equipmentSummary: string;
  baseLocation: string;
  lat: number;
  lng: number;
  assignedIncidentUuid: string | null;
  etaMinutes: number | null;
  radioFrequencyMhz: number;
  leadContact: string;
  updatedAt: string;
}

export interface ControlRoomDirective {
  id: string;
  issuedBy: string;
  severity: 'critical' | 'urgent' | 'advisory';
  sector: string;
  message: string;
  createdAt: string;
}

export type MapMarkerKind =
  | 'control_room'
  | 'shelter'
  | 'medical_camp'
  | 'supply_depot'
  | 'helipad'
  | 'hazard';

export interface MapMarker {
  id: string;
  kind: MapMarkerKind;
  label: string;
  description: string;
  lat: number;
  lng: number;
  capacityOrStatus: string;
  createdAt: string;
  userCreated: boolean;
}

export type DispatchableCategory = IncidentCategory;
