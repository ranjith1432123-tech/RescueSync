import { afterEach, describe, expect, it } from 'vitest';
import {
  DISASTER_SAFETY_GUIDES,
  getGuidesForActiveCategories,
  searchSafetyGuides,
} from '../data/safetyPrecautions';
import { ResqDatabase } from '../db/resqDb';
import {
  dispatchTeamToIncident,
  ensureSeededRescueTeams,
  issueControlDirective,
  transitionRescueTeamStatus,
} from '../services/controlRoomService';
import { createIncidentReport } from '../services/incidentService';
import {
  addCustomMapMarker,
  calculateDistanceKm,
  computeGeoBounds,
  ensureSeededMapMarkers,
  findNearestAvailableTeam,
  projectToSvg,
  unprojectFromSvg,
} from '../services/mapService';

const openDbs: ResqDatabase[] = [];

function makeTestDb(): ResqDatabase {
  const db = new ResqDatabase(`test_ctrl_${Math.random().toString(36).slice(2)}`);
  openDbs.push(db);
  return db;
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const db = openDbs.pop();
    if (db) {
      await db.delete();
    }
  }
});

describe('Control Room, Rescue Team Dispatch, Emergency Map & Safety Precautions', () => {
  it('seeds rescue teams and transitions a team through available -> on_the_way -> busy -> available with audit events', async () => {
    const db = makeTestDb();
    await ensureSeededRescueTeams(db);
    const teams = await db.rescueTeams.toArray();
    expect(teams.length).toBeGreaterThanOrEqual(6);

    const availableTeam = teams.find((t) => t.status === 'available');
    expect(availableTeam).toBeDefined();
    if (!availableTeam) return;

    const incident = await createIncidentReport(db, {
      isSos: true,
      category: 'medical',
      title: 'SOS: Cardiac arrest',
      description: 'Patient unconscious near bus stand',
      affectedPeople: 1,
      lifeThreatening: true,
      coordinates: {
        lat: 12.9716,
        lng: 77.5946,
        accuracyMeters: 10,
        capturedAt: '2026-12-11T09:00:00.000Z',
        source: 'gps',
      },
      reporterId: 'DEV-CTRL-1',
      reporterLocale: 'en',
    });

    const dispatched = await dispatchTeamToIncident(db, {
      teamId: availableTeam.id,
      incidentUuid: incident.uuid,
      etaMinutes: 7,
      actorId: 'EOC-TEST',
    });
    expect(dispatched.status).toBe('on_the_way');
    expect(dispatched.etaMinutes).toBe(7);
    expect(dispatched.assignedIncidentUuid).toBe(incident.uuid);

    const busy = await transitionRescueTeamStatus(db, {
      teamId: availableTeam.id,
      nextStatus: 'busy',
      actorId: 'EOC-TEST',
    });
    expect(busy.status).toBe('busy');
    expect(busy.etaMinutes).toBeNull();

    const freed = await transitionRescueTeamStatus(db, {
      teamId: availableTeam.id,
      nextStatus: 'available',
      actorId: 'EOC-TEST',
      markIncidentResolved: true,
    });
    expect(freed.status).toBe('available');
    expect(freed.assignedIncidentUuid).toBeNull();

    const events = await db.activityEvents
      .where('incidentUuid')
      .equals(incident.uuid)
      .toArray();
    const types = events.map((e) => e.eventType);
    expect(types).toContain('TEAM_DISPATCHED');
    expect(types).toContain('RESCUE_STARTED');
    expect(types).toContain('INCIDENT_RESOLVED');
  });

  it('persists Control Room broadcast directives', async () => {
    const db = makeTestDb();
    const directive = await issueControlDirective(db, {
      issuedBy: 'EOC-HQ',
      severity: 'critical',
      sector: 'Ward 4',
      message: 'Evacuate low-lying riverbanks immediately.',
    });
    const stored = await db.controlDirectives.get(directive.id);
    expect(stored?.severity).toBe('critical');
    expect(stored?.sector).toBe('Ward 4');
  });

  it('computes Haversine distances, round-trips SVG map projection, and finds nearest available rescue team', async () => {
    const db = makeTestDb();
    await ensureSeededRescueTeams(db);
    await ensureSeededMapMarkers(db);

    const teams = await db.rescueTeams.toArray();
    const markers = await db.mapMarkers.toArray();
    expect(markers.length).toBeGreaterThanOrEqual(6);

    const dist = calculateDistanceKm(12.9716, 77.5946, 12.9825, 77.5812);
    expect(dist).toBeGreaterThan(1);
    expect(dist).toBeLessThan(3);

    const bounds = computeGeoBounds([{ lat: 12.9716, lng: 77.5946 }], 1);
    const pt = projectToSvg(12.975, 77.6, bounds, 900, 480);
    const back = unprojectFromSvg(pt.x, pt.y, bounds, 900, 480);
    expect(back.lat).toBeCloseTo(12.975, 4);
    expect(back.lng).toBeCloseTo(77.6, 4);

    const nearest = findNearestAvailableTeam(12.9635, 77.6042, teams);
    expect(nearest?.team.status).toBe('available');

    const customPin = await addCustomMapMarker(db, {
      kind: 'hazard',
      label: 'Downed Tree',
      description: 'Road blocked',
      lat: 12.97,
      lng: 77.59,
      capacityOrStatus: 'BLOCKED',
    });
    expect(customPin.userCreated).toBe(true);
    expect(await db.mapMarkers.get(customPin.id)).toBeDefined();
  });

  it('matches disaster survival precautions by active incident category and search keyword', () => {
    expect(DISASTER_SAFETY_GUIDES.length).toBeGreaterThanOrEqual(9);
    const floodGuides = getGuidesForActiveCategories(['flood', 'fire']);
    const ids = floodGuides.map((g) => g.id);
    expect(ids).toContain('flood');
    expect(ids).toContain('fire');

    const gasSearch = searchSafetyGuides('gas');
    expect(gasSearch.some((g) => g.id === 'utility')).toBe(true);
  });
});
