import { appendActivityEvent, type ResqDatabase } from '../db/resqDb';
import type {
  ControlRoomDirective,
  RescueTeam,
  RescueTeamSpecialty,
  RescueTeamStatus,
} from '../types/controlRoom';
import { generateUuid } from '../utils/id';

export const DEFAULT_RESCUE_TEAMS: ReadonlyArray<Omit<RescueTeam, 'updatedAt'>> = [
  {
    id: 'RT-ALPHA-1',
    callsign: 'ALPHA-1',
    name: 'Swift-Water Flood Rescue Boat Unit',
    specialty: 'flood',
    status: 'available',
    personnelCount: 6,
    equipmentSummary: '2 Motorized Inflatable Boats, Throw Bags, Life Jackets, Sonar',
    baseLocation: 'North Sector Dockyard',
    lat: 12.9804,
    lng: 77.5902,
    assignedIncidentUuid: null,
    etaMinutes: null,
    radioFrequencyMhz: 145.5,
    leadContact: 'Cmdr. Raghav N.',
  },
  {
    id: 'RT-MED-2',
    callsign: 'MEDIC-2',
    name: 'Mobile Trauma & ALS Ambulance Squad',
    specialty: 'medical',
    status: 'available',
    personnelCount: 4,
    equipmentSummary: 'ALS Defibrillator, Oxygen Cylinders, Splints, Blood Warmers',
    baseLocation: 'District General Hospital Bay',
    lat: 12.9635,
    lng: 77.6042,
    assignedIncidentUuid: null,
    etaMinutes: null,
    radioFrequencyMhz: 145.5,
    leadContact: 'Dr. Meera S.',
  },
  {
    id: 'RT-USAR-3',
    callsign: 'USAR-3',
    name: 'Urban Search & Collapse Extraction Team',
    specialty: 'collapse',
    status: 'on_the_way',
    personnelCount: 8,
    equipmentSummary: 'Hydraulic Cutters, Acoustic Life Detectors, Canine K9, Shoring Jacks',
    baseLocation: 'Ward 4 Staging Yard',
    lat: 12.9762,
    lng: 77.5791,
    assignedIncidentUuid: null,
    etaMinutes: 9,
    radioFrequencyMhz: 433.5,
    leadContact: 'Insp. Vikram K.',
  },
  {
    id: 'RT-FIRE-4',
    callsign: 'FIRE-4',
    name: 'Heavy Fire & Hazmat Suppression Tender',
    specialty: 'fire',
    status: 'busy',
    personnelCount: 7,
    equipmentSummary: '4500L Foam Tender, Thermal Imaging Cameras, SCBA Breathing Sets',
    baseLocation: 'Central Fire Station',
    lat: 12.9682,
    lng: 77.5844,
    assignedIncidentUuid: null,
    etaMinutes: null,
    radioFrequencyMhz: 433.5,
    leadContact: 'Stn. Off. Arun P.',
  },
  {
    id: 'RT-RELIEF-5',
    callsign: 'RELIEF-5',
    name: 'Drone Recon & Emergency Supply Convoy',
    specialty: 'supply',
    status: 'available',
    personnelCount: 5,
    equipmentSummary: '4x4 Truck, 500L Potable Water, Ration Kits, Thermal Recon Drone',
    baseLocation: 'Civil Supplies Depot',
    lat: 12.9658,
    lng: 77.5762,
    assignedIncidentUuid: null,
    etaMinutes: null,
    radioFrequencyMhz: 144.8,
    leadContact: 'Capt. Divya R.',
  },
  {
    id: 'RT-COMMS-6',
    callsign: 'COMMS-6',
    name: 'HAM / LoRa Mobile Repeater Van',
    specialty: 'comms',
    status: 'available',
    personnelCount: 3,
    equipmentSummary: '50W VHF/HF Transceiver, 12m Telescopic Mast, Solar Generator, LoRa GW',
    baseLocation: 'District EOC Control Room',
    lat: 12.9718,
    lng: 77.5948,
    assignedIncidentUuid: null,
    etaMinutes: null,
    radioFrequencyMhz: 7.05,
    leadContact: 'VU2KARN / Karthik',
  },
];

export async function ensureSeededRescueTeams(db: ResqDatabase): Promise<void> {
  const count = await db.rescueTeams.count();
  if (count > 0) return;
  const now = new Date().toISOString();
  await db.rescueTeams.bulkAdd(
    DEFAULT_RESCUE_TEAMS.map((t) => ({
      ...t,
      updatedAt: now,
    })),
  );
}

export async function dispatchTeamToIncident(
  db: ResqDatabase,
  params: {
    teamId: string;
    incidentUuid: string;
    etaMinutes: number;
    actorId: string;
    now?: Date;
  },
): Promise<RescueTeam> {
  const now = params.now ?? new Date();
  const team = await db.rescueTeams.get(params.teamId);
  if (!team) {
    throw new Error(`Rescue team ${params.teamId} not found.`);
  }
  const incident = await db.reports.get(params.incidentUuid);
  if (!incident) {
    throw new Error(`Incident ${params.incidentUuid} not found.`);
  }

  const cleanEta = Math.max(1, Math.min(240, Math.round(params.etaMinutes)));
  const updated: RescueTeam = {
    ...team,
    status: 'on_the_way',
    assignedIncidentUuid: incident.uuid,
    etaMinutes: cleanEta,
    updatedAt: now.toISOString(),
  };

  await db.rescueTeams.put(updated);
  await appendActivityEvent(db, {
    id: generateUuid(),
    incidentUuid: incident.uuid,
    eventType: 'TEAM_DISPATCHED',
    actorId: params.actorId,
    actorRole: 'coordinator',
    timestamp: now.toISOString(),
    summary: `Control Room dispatched ${updated.callsign} (${updated.name}) — ETA ${cleanEta} min`,
    metadata: {
      teamId: updated.id,
      callsign: updated.callsign,
      etaMinutes: cleanEta,
      radioFrequencyMhz: updated.radioFrequencyMhz,
    },
  });

  return updated;
}

export async function transitionRescueTeamStatus(
  db: ResqDatabase,
  params: {
    teamId: string;
    nextStatus: RescueTeamStatus;
    actorId: string;
    etaMinutes?: number | null;
    markIncidentResolved?: boolean;
    now?: Date;
  },
): Promise<RescueTeam> {
  const now = params.now ?? new Date();
  const team = await db.rescueTeams.get(params.teamId);
  if (!team) {
    throw new Error(`Rescue team ${params.teamId} not found.`);
  }

  const prevIncidentUuid = team.assignedIncidentUuid;
  const shouldClearAssignment =
    params.nextStatus === 'available' || params.nextStatus === 'offline';

  const updated: RescueTeam = {
    ...team,
    status: params.nextStatus,
    assignedIncidentUuid: shouldClearAssignment ? null : team.assignedIncidentUuid,
    etaMinutes:
      params.nextStatus === 'on_the_way'
        ? params.etaMinutes ?? team.etaMinutes ?? 10
        : null,
    updatedAt: now.toISOString(),
  };

  await db.rescueTeams.put(updated);

  if (prevIncidentUuid) {
    if (params.nextStatus === 'busy') {
      await appendActivityEvent(db, {
        id: generateUuid(),
        incidentUuid: prevIncidentUuid,
        eventType: 'RESCUE_STARTED',
        actorId: updated.callsign,
        actorRole: 'volunteer',
        timestamp: now.toISOString(),
        summary: `${updated.callsign} arrived on scene and started rescue operations (status: BUSY).`,
        metadata: {
          teamId: updated.id,
          callsign: updated.callsign,
        },
      });
    } else if (params.nextStatus === 'available' && params.markIncidentResolved) {
      await appendActivityEvent(db, {
        id: generateUuid(),
        incidentUuid: prevIncidentUuid,
        eventType: 'INCIDENT_RESOLVED',
        actorId: params.actorId,
        actorRole: 'coordinator',
        timestamp: now.toISOString(),
        summary: `${updated.callsign} completed rescue mission; team returned to AVAILABLE standby.`,
        metadata: {
          teamId: updated.id,
          callsign: updated.callsign,
        },
      });
    }
  }

  return updated;
}

export async function createRescueTeam(
  db: ResqDatabase,
  params: {
    callsign: string;
    name: string;
    specialty: RescueTeamSpecialty;
    personnelCount: number;
    equipmentSummary: string;
    baseLocation: string;
    lat: number;
    lng: number;
    radioFrequencyMhz: number;
    leadContact: string;
  },
): Promise<RescueTeam> {
  const cleanCallsign = params.callsign.trim().toUpperCase();
  const cleanName = params.name.trim();
  if (!cleanCallsign || !cleanName) {
    throw new Error('Callsign and team name are required.');
  }

  const team: RescueTeam = {
    id: `RT-${generateUuid().slice(0, 8).toUpperCase()}`,
    callsign: cleanCallsign,
    name: cleanName,
    specialty: params.specialty,
    status: 'available',
    personnelCount: Math.max(1, Math.round(params.personnelCount)),
    equipmentSummary: params.equipmentSummary.trim() || 'Standard Disaster Response Kit',
    baseLocation: params.baseLocation.trim() || 'Forward Staging Post',
    lat: Number(params.lat.toFixed(6)),
    lng: Number(params.lng.toFixed(6)),
    assignedIncidentUuid: null,
    etaMinutes: null,
    radioFrequencyMhz: Number(params.radioFrequencyMhz.toFixed(3)),
    leadContact: params.leadContact.trim() || 'Duty Officer',
    updatedAt: new Date().toISOString(),
  };

  await db.rescueTeams.add(team);
  return team;
}

export async function issueControlDirective(
  db: ResqDatabase,
  params: {
    issuedBy: string;
    severity: 'critical' | 'urgent' | 'advisory';
    sector: string;
    message: string;
  },
): Promise<ControlRoomDirective> {
  const cleanMsg = params.message.trim();
  if (!cleanMsg) {
    throw new Error('Control room directive message cannot be empty.');
  }

  const directive: ControlRoomDirective = {
    id: generateUuid(),
    issuedBy: params.issuedBy.trim() || 'EOC-COMMAND',
    severity: params.severity,
    sector: params.sector.trim() || 'ALL SECTORS',
    message: cleanMsg,
    createdAt: new Date().toISOString(),
  };

  await db.controlDirectives.add(directive);
  return directive;
}
