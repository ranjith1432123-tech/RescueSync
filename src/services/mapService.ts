import type { ResqDatabase } from '../db/resqDb';
import type { MapMarker, MapMarkerKind, RescueTeam } from '../types/controlRoom';
import { generateUuid } from '../utils/id';

export interface GeoBounds {
  centerLat: number;
  centerLng: number;
  latSpan: number;
  lngSpan: number;
}

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

export function calculateBearingCardinal(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): string {
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8];
}

export function computeGeoBounds(
  points: ReadonlyArray<{ lat: number; lng: number }>,
  zoomFactor = 1,
): GeoBounds {
  if (points.length === 0) {
    return {
      centerLat: 12.9716,
      centerLng: 77.5946,
      latSpan: 0.08 / zoomFactor,
      lngSpan: 0.1 / zoomFactor,
    };
  }

  let minLat = points[0].lat;
  let maxLat = points[0].lat;
  let minLng = points[0].lng;
  let maxLng = points[0].lng;

  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }

  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;
  const rawLatSpan = Math.max(0.03, (maxLat - minLat) * 1.45);
  const rawLngSpan = Math.max(0.04, (maxLng - minLng) * 1.45);

  return {
    centerLat,
    centerLng,
    latSpan: rawLatSpan / Math.max(0.25, zoomFactor),
    lngSpan: rawLngSpan / Math.max(0.25, zoomFactor),
  };
}

export function projectToSvg(
  lat: number,
  lng: number,
  bounds: GeoBounds,
  width: number,
  height: number,
): { x: number; y: number } {
  const minLng = bounds.centerLng - bounds.lngSpan / 2;
  const maxLat = bounds.centerLat + bounds.latSpan / 2;
  const x = ((lng - minLng) / bounds.lngSpan) * width;
  const y = ((maxLat - lat) / bounds.latSpan) * height;
  return { x, y };
}

export function unprojectFromSvg(
  x: number,
  y: number,
  bounds: GeoBounds,
  width: number,
  height: number,
): { lat: number; lng: number } {
  const minLng = bounds.centerLng - bounds.lngSpan / 2;
  const maxLat = bounds.centerLat + bounds.latSpan / 2;
  const lng = minLng + (x / width) * bounds.lngSpan;
  const lat = maxLat - (y / height) * bounds.latSpan;
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

export const DEFAULT_MAP_MARKERS: ReadonlyArray<Omit<MapMarker, 'createdAt'>> = [
  {
    id: 'MK-CTRL-HQ',
    kind: 'control_room',
    label: 'District EOC Control Room',
    description: '24x7 Incident Command Post, HAM Repeater & Dispatch HQ',
    lat: 12.9716,
    lng: 77.5946,
    capacityOrStatus: 'ACTIVE · 145.500 MHz',
    userCreated: false,
  },
  {
    id: 'MK-SHELTER-W4',
    kind: 'shelter',
    label: 'Ward 4 High School Shelter',
    description: 'Elevated dry shelter, backup generator, drinking water & blankets',
    lat: 12.9825,
    lng: 77.5812,
    capacityOrStatus: '140 / 250 beds open',
    userCreated: false,
  },
  {
    id: 'MK-MED-CAMP-1',
    kind: 'medical_camp',
    label: 'Rapid Trauma & Triage Camp',
    description: 'Emergency trauma stabilization, oxygen, IV fluids & ambulance bay',
    lat: 12.9612,
    lng: 77.6064,
    capacityOrStatus: '24/7 Trauma Ready',
    userCreated: false,
  },
  {
    id: 'MK-SUPPLY-DEPOT',
    kind: 'supply_depot',
    label: 'Civil Supplies & Water Depot',
    description: 'Clean potable water tankers, MRE ration packs, solar lanterns',
    lat: 12.9658,
    lng: 77.5754,
    capacityOrStatus: 'Stocked 72h reserve',
    userCreated: false,
  },
  {
    id: 'MK-HELIPAD-N',
    kind: 'helipad',
    label: 'North Parade Helipad LZ',
    description: 'Cleared helicopter landing zone for critical medevac airlift',
    lat: 12.9891,
    lng: 77.6018,
    capacityOrStatus: 'Clear · Wind 8kt',
    userCreated: false,
  },
  {
    id: 'MK-HAZARD-BRIDGE',
    kind: 'hazard',
    label: 'Low-Lying Bridge Flash Flood',
    description: 'Submerged approach road (>1.2m water); impassable for sedans',
    lat: 12.9574,
    lng: 77.5882,
    capacityOrStatus: 'ROAD CLOSED',
    userCreated: false,
  },
];

export async function ensureSeededMapMarkers(db: ResqDatabase): Promise<void> {
  const count = await db.mapMarkers.count();
  if (count > 0) return;
  const now = new Date().toISOString();
  await db.mapMarkers.bulkAdd(
    DEFAULT_MAP_MARKERS.map((m) => ({
      ...m,
      createdAt: now,
    })),
  );
}

export async function addCustomMapMarker(
  db: ResqDatabase,
  params: {
    kind: MapMarkerKind;
    label: string;
    description: string;
    lat: number;
    lng: number;
    capacityOrStatus: string;
  },
): Promise<MapMarker> {
  const marker: MapMarker = {
    id: `MK-${generateUuid().slice(0, 8).toUpperCase()}`,
    kind: params.kind,
    label: params.label.trim() || 'Field Pin',
    description: params.description.trim() || 'Marked on tactical emergency map',
    lat: Number(params.lat.toFixed(6)),
    lng: Number(params.lng.toFixed(6)),
    capacityOrStatus: params.capacityOrStatus.trim() || 'Active',
    createdAt: new Date().toISOString(),
    userCreated: true,
  };
  await db.mapMarkers.add(marker);
  return marker;
}

export function findNearestAvailableTeam(
  lat: number,
  lng: number,
  teams: RescueTeam[],
): { team: RescueTeam; distanceKm: number; bearing: string } | null {
  const available = teams.filter((t) => t.status === 'available');
  if (available.length === 0) return null;

  let best = available[0];
  let bestDist = calculateDistanceKm(lat, lng, best.lat, best.lng);
  for (let i = 1; i < available.length; i += 1) {
    const d = calculateDistanceKm(lat, lng, available[i].lat, available[i].lng);
    if (d < bestDist) {
      bestDist = d;
      best = available[i];
    }
  }
  return {
    team: best,
    distanceKm: bestDist,
    bearing: calculateBearingCardinal(lat, lng, best.lat, best.lng),
  };
}

export function findNearestSafeZone(
  lat: number,
  lng: number,
  markers: MapMarker[],
): { marker: MapMarker; distanceKm: number; bearing: string } | null {
  const safe = markers.filter(
    (m) => m.kind === 'shelter' || m.kind === 'medical_camp',
  );
  if (safe.length === 0) return null;

  let best = safe[0];
  let bestDist = calculateDistanceKm(lat, lng, best.lat, best.lng);
  for (let i = 1; i < safe.length; i += 1) {
    const d = calculateDistanceKm(lat, lng, safe[i].lat, safe[i].lng);
    if (d < bestDist) {
      bestDist = d;
      best = safe[i];
    }
  }
  return {
    marker: best,
    distanceKm: bestDist,
    bearing: calculateBearingCardinal(lat, lng, best.lat, best.lng),
  };
}
