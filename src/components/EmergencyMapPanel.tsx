import {
  AlertOctagon,
  Building2,
  Compass,
  Cross,
  ExternalLink,
  Flame,
  History,
  Layers,
  LocateFixed,
  MapPin,
  Navigation,
  Package,
  Plus,
  Radio,
  ShieldAlert,
  Trash2,
  Truck,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useMemo, useState, type MouseEvent } from 'react';
import type { ResqDatabase } from '../db/resqDb';
import { captureBrowserLocation } from '../services/geolocation';
import {
  addCustomMapMarker,
  calculateBearingCardinal,
  calculateDistanceKm,
  computeGeoBounds,
  findNearestAvailableTeam,
  findNearestSafeZone,
  projectToSvg,
  unprojectFromSvg,
} from '../services/mapService';
import type {
  MapMarker,
  MapMarkerKind,
  RescueTeam,
  RescueTeamStatus,
} from '../types/controlRoom';
import type { Coordinates, IncidentReport } from '../types/incident';
import { useToast } from './ui/useToast';

interface EmergencyMapPanelProps {
  db: ResqDatabase;
  reports: IncidentReport[];
  rescueTeams: RescueTeam[];
  mapMarkers: MapMarker[];
  onInspectTimeline: (uuid: string) => void;
  onGoToControlRoom: () => void;
}

type SelectedItem =
  | { type: 'incident'; item: IncidentReport }
  | { type: 'team'; item: RescueTeam }
  | { type: 'marker'; item: MapMarker }
  | null;

const SVG_WIDTH = 900;
const SVG_HEIGHT = 480;

const MARKER_META: Record<
  MapMarkerKind,
  { label: string; color: string; bgBadge: string }
> = {
  control_room: {
    label: 'Control Room',
    color: '#38bdf8',
    bgBadge: 'border-sky-400/50 bg-sky-500/15 text-sky-200',
  },
  shelter: {
    label: 'Shelter',
    color: '#10b981',
    bgBadge: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
  },
  medical_camp: {
    label: 'Medical Camp',
    color: '#22d3ee',
    bgBadge: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200',
  },
  supply_depot: {
    label: 'Supply Depot',
    color: '#a78bfa',
    bgBadge: 'border-violet-400/50 bg-violet-500/15 text-violet-200',
  },
  helipad: {
    label: 'Helipad LZ',
    color: '#f59e0b',
    bgBadge: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
  },
  hazard: {
    label: 'Hazard Zone',
    color: '#f43f5e',
    bgBadge: 'border-rose-400/50 bg-rose-500/15 text-rose-200',
  },
};

const TEAM_STATUS_COLORS: Record<RescueTeamStatus, string> = {
  available: '#10b981',
  on_the_way: '#f59e0b',
  busy: '#f43f5e',
  offline: '#64748b',
};

export function EmergencyMapPanel({
  db,
  reports,
  rescueTeams,
  mapMarkers,
  onInspectTimeline,
  onGoToControlRoom,
}: EmergencyMapPanelProps) {
  const { pushToast } = useToast();

  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ lat: 0, lng: 0 });
  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);

  const [showIncidents, setShowIncidents] = useState(true);
  const [showTeams, setShowTeams] = useState(true);
  const [showSafeZones, setShowSafeZones] = useState(true);
  const [showHazards, setShowHazards] = useState(true);

  const [selected, setSelected] = useState<SelectedItem>(null);
  const [pinMode, setPinMode] = useState(false);
  const [draftPinCoords, setDraftPinCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [draftKind, setDraftKind] = useState<MapMarkerKind>('hazard');
  const [draftLabel, setDraftLabel] = useState('');
  const [draftDesc, setDraftDesc] = useState('');

  const plottedIncidents = useMemo(
    () => reports.filter((r) => r.cancelledAt === null && r.coordinates !== null),
    [reports],
  );

  const unlocatedIncidentsCount = useMemo(
    () => reports.filter((r) => r.cancelledAt === null && r.coordinates === null).length,
    [reports],
  );

  const bounds = useMemo(() => {
    const pts: Array<{ lat: number; lng: number }> = [];
    for (const m of mapMarkers) pts.push({ lat: m.lat, lng: m.lng });
    for (const t of rescueTeams) pts.push({ lat: t.lat, lng: t.lng });
    for (const inc of plottedIncidents) {
      if (inc.coordinates) {
        pts.push({ lat: inc.coordinates.lat, lng: inc.coordinates.lng });
      }
    }
    if (userCoords) pts.push({ lat: userCoords.lat, lng: userCoords.lng });

    const base = computeGeoBounds(pts, zoom);
    return {
      ...base,
      centerLat: base.centerLat + panOffset.lat,
      centerLng: base.centerLng + panOffset.lng,
    };
  }, [mapMarkers, rescueTeams, plottedIncidents, userCoords, zoom, panOffset]);

  const referenceLat = userCoords?.lat ?? bounds.centerLat;
  const referenceLng = userCoords?.lng ?? bounds.centerLng;
  const nearestSafe = useMemo(
    () => findNearestSafeZone(referenceLat, referenceLng, mapMarkers),
    [referenceLat, referenceLng, mapMarkers],
  );
  const nearestTeam = useMemo(
    () => findNearestAvailableTeam(referenceLat, referenceLng, rescueTeams),
    [referenceLat, referenceLng, rescueTeams],
  );

  const handleLocateMe = async () => {
    setLocating(true);
    const res = await captureBrowserLocation();
    setLocating(false);
    if (res.ok && res.coordinates) {
      setUserCoords(res.coordinates);
      setPanOffset({ lat: 0, lng: 0 });
      pushToast({
        title: 'GPS Position Locked on Emergency Map',
        description: `${res.coordinates.lat}, ${res.coordinates.lng}`,
        variant: 'success',
      });
    } else {
      pushToast({
        title: 'GPS unavailable',
        description: res.error ?? 'Using sector command coordinates.',
        variant: 'warning',
      });
    }
  };

  const handleSvgClick = (e: MouseEvent<SVGSVGElement>) => {
    if (!pinMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * SVG_WIDTH;
    const y = ((e.clientY - rect.top) / rect.height) * SVG_HEIGHT;
    const coords = unprojectFromSvg(x, y, bounds, SVG_WIDTH, SVG_HEIGHT);
    setDraftPinCoords(coords);
  };

  const handleSavePin = async () => {
    if (!draftPinCoords) return;
    const created = await addCustomMapMarker(db, {
      kind: draftKind,
      label: draftLabel || `${MARKER_META[draftKind].label} Pin`,
      description: draftDesc || 'Field-reported tactical marker',
      lat: draftPinCoords.lat,
      lng: draftPinCoords.lng,
      capacityOrStatus: draftKind === 'hazard' ? 'HAZARD ACTIVE' : 'OPEN',
    });
    setDraftPinCoords(null);
    setDraftLabel('');
    setDraftDesc('');
    setPinMode(false);
    setSelected({ type: 'marker', item: created });
    pushToast({
      title: `Map Pin Added: ${created.label}`,
      description: `${created.lat}, ${created.lng} saved offline in IndexedDB`,
      variant: 'success',
    });
  };

  const handleDeleteMarker = async (marker: MapMarker) => {
    await db.mapMarkers.delete(marker.id);
    setSelected(null);
    pushToast({
      title: 'Custom map pin removed',
      variant: 'info',
    });
  };

  const centerPt = projectToSvg(
    bounds.centerLat,
    bounds.centerLng,
    bounds,
    SVG_WIDTH,
    SVG_HEIGHT,
  );

  return (
    <div className="space-y-5 text-left">
      {/* Top Proximity & Action Bar */}
      <div className="grid gap-3 md:grid-cols-3">
        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">Nearest Safe Shelter / Med</span>
            <Building2 className="h-4 w-4 text-emerald-400" />
          </div>
          {nearestSafe ? (
            <div className="mt-1.5">
              <div className="text-sm font-bold text-white">{nearestSafe.marker.label}</div>
              <div className="mt-0.5 font-mono text-xs text-emerald-300">
                {nearestSafe.distanceKm} km {nearestSafe.bearing} · {nearestSafe.marker.capacityOrStatus}
              </div>
            </div>
          ) : (
            <div className="mt-1.5 text-xs text-slate-400">No shelter markers plotted.</div>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">Nearest Available Unit</span>
            <Truck className="h-4 w-4 text-cyan-400" />
          </div>
          {nearestTeam ? (
            <div className="mt-1.5">
              <div className="text-sm font-bold text-white">
                {nearestTeam.team.callsign} · {nearestTeam.team.name}
              </div>
              <div className="mt-0.5 font-mono text-xs text-cyan-300">
                {nearestTeam.distanceKm} km {nearestTeam.bearing} · {nearestTeam.team.personnelCount}{' '}
                personnel
              </div>
            </div>
          ) : (
            <div className="mt-1.5 text-xs text-amber-300">
              All rescue units currently busy or on the way.
            </div>
          )}
        </div>

        <div className="glass-panel flex flex-col justify-between rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold uppercase tracking-wider">Tactical GPS &amp; Pins</span>
            <Compass className="h-4 w-4 text-violet-400" />
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                void handleLocateMe();
              }}
              disabled={locating}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              {locating ? 'Locking GPS...' : 'Locate Me'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPinMode((p) => !p);
                setDraftPinCoords(null);
              }}
              aria-pressed={pinMode}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                pinMode
                  ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                  : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-600'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              {pinMode ? 'Click Map to Drop Pin' : 'Drop Hazard / Shelter Pin'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Map Canvas + Inspector */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass-panel-elevated rounded-2xl p-4 sm:p-5 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">
                Offline-First Tactical Emergency Map
              </h2>
              <p className="text-xs text-slate-400">
                Real lat/lng projection of SOS beacons, incidents, rescue units, shelters &amp; hazard
                zones.
                {unlocatedIncidentsCount > 0 &&
                  ` (${unlocatedIncidentsCount} local incident(s) without GPS)`}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((z) => Math.min(4, Number((z + 0.4).toFixed(2))))}
                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-cyan-400/50"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.4).toFixed(2))))}
                className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:border-cyan-400/50"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPanOffset({ lat: 0, lng: 0 });
                }}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Fit All
              </button>
            </div>
          </div>

          {/* Layer Filter Toggles */}
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Layers className="h-3.5 w-3.5" />
              Layers:
            </span>
            {[
              {
                label: `Incidents & SOS (${plottedIncidents.length})`,
                active: showIncidents,
                toggle: () => setShowIncidents((v) => !v),
                color: 'border-rose-500/45 bg-rose-500/15 text-rose-200',
              },
              {
                label: `Rescue Teams (${rescueTeams.length})`,
                active: showTeams,
                toggle: () => setShowTeams((v) => !v),
                color: 'border-amber-500/45 bg-amber-500/15 text-amber-200',
              },
              {
                label: 'Shelters / Med / HQ',
                active: showSafeZones,
                toggle: () => setShowSafeZones((v) => !v),
                color: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200',
              },
              {
                label: 'Hazard Zones',
                active: showHazards,
                toggle: () => setShowHazards((v) => !v),
                color: 'border-violet-500/45 bg-violet-500/15 text-violet-200',
              },
            ].map((layer) => (
              <button
                key={layer.label}
                type="button"
                onClick={layer.toggle}
                aria-pressed={layer.active}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                  layer.active
                    ? layer.color
                    : 'border-slate-800 bg-slate-950 text-slate-500'
                }`}
              >
                {layer.label}
              </button>
            ))}
          </div>

          {/* Interactive SVG Tactical Map */}
          <div className="relative overflow-hidden rounded-xl border border-slate-800 bg-[#040914]">
            <svg
              viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
              onClick={handleSvgClick}
              className={`h-auto w-full ${pinMode ? 'cursor-crosshair' : 'cursor-default'}`}
              role="img"
              aria-label="Offline Emergency Tactical Map"
            >
              {/* Coordinate Grid */}
              {[1, 2, 3, 4, 5].map((i) => (
                <g key={`grid-${i}`}>
                  <line
                    x1={(SVG_WIDTH / 6) * i}
                    y1={0}
                    x2={(SVG_WIDTH / 6) * i}
                    y2={SVG_HEIGHT}
                    stroke="#0f172a"
                    strokeWidth="1"
                  />
                  <line
                    x1={0}
                    y1={(SVG_HEIGHT / 6) * i}
                    x2={SVG_WIDTH}
                    y2={(SVG_HEIGHT / 6) * i}
                    stroke="#0f172a"
                    strokeWidth="1"
                  />
                </g>
              ))}

              {/* Tactical Range Rings */}
              {[90, 180, 270].map((r, idx) => (
                <g key={`ring-${r}`}>
                  <circle
                    cx={centerPt.x}
                    cy={centerPt.y}
                    r={r}
                    fill="none"
                    stroke="#1e293b"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                  />
                  <text
                    x={centerPt.x + r - 26}
                    y={centerPt.y - 6}
                    fill="#475569"
                    fontSize="10"
                    fontFamily="monospace"
                  >
                    {(idx + 1) * 1.5}km
                  </text>
                </g>
              ))}

              {/* Active Dispatch Route Vectors (Rescue Team -> Assigned Incident) */}
              {showTeams &&
                rescueTeams
                  .filter((t) => t.assignedIncidentUuid && t.status !== 'available')
                  .map((team) => {
                    const inc = plottedIncidents.find(
                      (r) => r.uuid === team.assignedIncidentUuid,
                    );
                    if (!inc?.coordinates) return null;
                    const p1 = projectToSvg(
                      team.lat,
                      team.lng,
                      bounds,
                      SVG_WIDTH,
                      SVG_HEIGHT,
                    );
                    const p2 = projectToSvg(
                      inc.coordinates.lat,
                      inc.coordinates.lng,
                      bounds,
                      SVG_WIDTH,
                      SVG_HEIGHT,
                    );
                    return (
                      <g key={`route-${team.id}`}>
                        <line
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke={team.status === 'on_the_way' ? '#f59e0b' : '#f43f5e'}
                          strokeWidth="2.5"
                          strokeDasharray="6 4"
                        />
                      </g>
                    );
                  })}

              {/* Map Markers (Control Room, Shelters, Med Camps, Hazards) */}
              {mapMarkers
                .filter((m) =>
                  m.kind === 'hazard' ? showHazards : showSafeZones,
                )
                .map((m) => {
                  const pt = projectToSvg(m.lat, m.lng, bounds, SVG_WIDTH, SVG_HEIGHT);
                  const meta = MARKER_META[m.kind];
                  const isSelected =
                    selected?.type === 'marker' && selected.item.id === m.id;
                  return (
                    <g
                      key={m.id}
                      transform={`translate(${pt.x}, ${pt.y})`}
                      onClick={(ev) => {
                        if (pinMode) return;
                        ev.stopPropagation();
                        setSelected({ type: 'marker', item: m });
                      }}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <circle
                          r="19"
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2"
                          strokeDasharray="3 3"
                        />
                      )}
                      {m.kind === 'hazard' ? (
                        <polygon
                          points="0,-13 13,11 -13,11"
                          fill="rgba(244, 63, 94, 0.25)"
                          stroke={meta.color}
                          strokeWidth="2"
                        />
                      ) : (
                        <rect
                          x="-11"
                          y="-11"
                          width="22"
                          height="22"
                          rx="6"
                          fill="#091326"
                          stroke={meta.color}
                          strokeWidth="2"
                        />
                      )}
                      <text
                        y="4"
                        textAnchor="middle"
                        fill={meta.color}
                        fontSize="10"
                        fontWeight="800"
                        fontFamily="monospace"
                      >
                        {m.kind === 'control_room'
                          ? 'HQ'
                          : m.kind === 'shelter'
                            ? 'SH'
                            : m.kind === 'medical_camp'
                              ? '+'
                              : m.kind === 'supply_depot'
                                ? 'SP'
                                : m.kind === 'helipad'
                                  ? 'H'
                                  : '!'}
                      </text>
                      <text
                        y="23"
                        textAnchor="middle"
                        fill="#cbd5e1"
                        fontSize="10"
                        fontWeight="600"
                      >
                        {m.label.slice(0, 20)}
                      </text>
                    </g>
                  );
                })}

              {/* Rescue Teams */}
              {showTeams &&
                rescueTeams.map((team) => {
                  const pt = projectToSvg(
                    team.lat,
                    team.lng,
                    bounds,
                    SVG_WIDTH,
                    SVG_HEIGHT,
                  );
                  const color = TEAM_STATUS_COLORS[team.status];
                  const isSelected =
                    selected?.type === 'team' && selected.item.id === team.id;
                  return (
                    <g
                      key={team.id}
                      transform={`translate(${pt.x}, ${pt.y})`}
                      onClick={(ev) => {
                        if (pinMode) return;
                        ev.stopPropagation();
                        setSelected({ type: 'team', item: team });
                      }}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <circle
                          r="20"
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2"
                          strokeDasharray="3 3"
                        />
                      )}
                      <circle
                        r="13"
                        fill="#081224"
                        stroke={color}
                        strokeWidth="2.5"
                      />
                      <text
                        y="3.5"
                        textAnchor="middle"
                        fill={color}
                        fontSize="9"
                        fontWeight="800"
                        fontFamily="monospace"
                      >
                        RT
                      </text>
                      <text
                        y="-18"
                        textAnchor="middle"
                        fill={color}
                        fontSize="9.5"
                        fontWeight="700"
                        fontFamily="monospace"
                      >
                        {team.callsign} ({team.status.replace('_', ' ').toUpperCase()})
                      </text>
                    </g>
                  );
                })}

              {/* Active Incidents & SOS */}
              {showIncidents &&
                plottedIncidents.map((inc) => {
                  if (!inc.coordinates) return null;
                  const pt = projectToSvg(
                    inc.coordinates.lat,
                    inc.coordinates.lng,
                    bounds,
                    SVG_WIDTH,
                    SVG_HEIGHT,
                  );
                  const color =
                    inc.priority.level === 'HIGH'
                      ? '#f43f5e'
                      : inc.priority.level === 'MEDIUM'
                        ? '#f59e0b'
                        : '#22d3ee';
                  const isSelected =
                    selected?.type === 'incident' && selected.item.uuid === inc.uuid;
                  return (
                    <g
                      key={inc.uuid}
                      transform={`translate(${pt.x}, ${pt.y})`}
                      onClick={(ev) => {
                        if (pinMode) return;
                        ev.stopPropagation();
                        setSelected({ type: 'incident', item: inc });
                      }}
                      className="cursor-pointer"
                    >
                      {inc.isSos && (
                        <circle
                          r="20"
                          fill="none"
                          stroke="#f43f5e"
                          strokeOpacity="0.55"
                          strokeWidth="2"
                        />
                      )}
                      {isSelected && (
                        <circle
                          r="24"
                          fill="none"
                          stroke="#ffffff"
                          strokeWidth="2"
                          strokeDasharray="3 3"
                        />
                      )}
                      <circle r="11" fill={color} stroke="#040914" strokeWidth="2" />
                      <text
                        y="3.5"
                        textAnchor="middle"
                        fill="#040914"
                        fontSize="9"
                        fontWeight="900"
                        fontFamily="monospace"
                      >
                        {inc.isSos ? 'SOS' : 'INC'}
                      </text>
                      <text
                        y="23"
                        textAnchor="middle"
                        fill="#f8fafc"
                        fontSize="10"
                        fontWeight="700"
                      >
                        {inc.title.slice(0, 22)}
                      </text>
                    </g>
                  );
                })}

              {/* User Live GPS Location */}
              {userCoords && (
                <g
                  transform={`translate(${
                    projectToSvg(
                      userCoords.lat,
                      userCoords.lng,
                      bounds,
                      SVG_WIDTH,
                      SVG_HEIGHT,
                    ).x
                  }, ${
                    projectToSvg(
                      userCoords.lat,
                      userCoords.lng,
                      bounds,
                      SVG_WIDTH,
                      SVG_HEIGHT,
                    ).y
                  })`}
                >
                  <circle r="14" fill="rgba(34, 211, 238, 0.25)" />
                  <circle r="6" fill="#22d3ee" stroke="#ffffff" strokeWidth="2" />
                  <text
                    y="-14"
                    textAnchor="middle"
                    fill="#67e8f9"
                    fontSize="10"
                    fontWeight="800"
                    fontFamily="monospace"
                  >
                    YOU
                  </text>
                </g>
              )}

              {/* Draft Pin Preview */}
              {draftPinCoords && (
                <g
                  transform={`translate(${
                    projectToSvg(
                      draftPinCoords.lat,
                      draftPinCoords.lng,
                      bounds,
                      SVG_WIDTH,
                      SVG_HEIGHT,
                    ).x
                  }, ${
                    projectToSvg(
                      draftPinCoords.lat,
                      draftPinCoords.lng,
                      bounds,
                      SVG_WIDTH,
                      SVG_HEIGHT,
                    ).y
                  })`}
                >
                  <circle r="12" fill="rgba(251, 191, 36, 0.35)" stroke="#fbbf24" strokeWidth="2" />
                </g>
              )}
            </svg>

            {/* Pan Controls Overlay */}
            <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/85 p-1 text-[10px] font-mono text-slate-300">
              <button
                type="button"
                onClick={() => setPanOffset((p) => ({ ...p, lng: p.lng - 0.01 }))}
                className="rounded px-2 py-1 hover:bg-slate-800"
              >
                W
              </button>
              <button
                type="button"
                onClick={() => setPanOffset((p) => ({ ...p, lat: p.lat + 0.01 }))}
                className="rounded px-2 py-1 hover:bg-slate-800"
              >
                N
              </button>
              <button
                type="button"
                onClick={() => setPanOffset((p) => ({ ...p, lat: p.lat - 0.01 }))}
                className="rounded px-2 py-1 hover:bg-slate-800"
              >
                S
              </button>
              <button
                type="button"
                onClick={() => setPanOffset((p) => ({ ...p, lng: p.lng + 0.01 }))}
                className="rounded px-2 py-1 hover:bg-slate-800"
              >
                E
              </button>
            </div>
          </div>

          {/* Map Legend */}
          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> SOS / HIGH Incident
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Team Available / Shelter
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Team On The Way
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-400" /> Team Busy / Hazard
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Control Room HQ
            </span>
          </div>
        </section>

        {/* Right: Pin Creator or Marker Inspector */}
        <section className="glass-panel rounded-2xl p-5 lg:col-span-4">
          {pinMode && draftPinCoords ? (
            <div className="space-y-3">
              <h3 className="text-base font-bold text-amber-200">
                Save New Tactical Map Pin
              </h3>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 font-mono text-xs text-cyan-300">
                {draftPinCoords.lat}, {draftPinCoords.lng}
              </div>

              <label className="block text-xs font-semibold text-slate-300">
                Pin Type
                <select
                  value={draftKind}
                  onChange={(e) => setDraftKind(e.target.value as MapMarkerKind)}
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="hazard">Hazard / Roadblock</option>
                  <option value="shelter">Emergency Shelter</option>
                  <option value="medical_camp">Medical Aid Camp</option>
                  <option value="supply_depot">Supply / Water Point</option>
                  <option value="helipad">Helipad LZ</option>
                  <option value="control_room">Forward Control Post</option>
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-300">
                Label
                <input
                  type="text"
                  value={draftLabel}
                  onChange={(e) => setDraftLabel(e.target.value)}
                  placeholder="e.g. Fallen Transformer / Dry Shelter"
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-300">
                Field Notes
                <textarea
                  rows={2}
                  value={draftDesc}
                  onChange={(e) => setDraftDesc(e.target.value)}
                  placeholder="Access details, water depth, capacity..."
                  className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </label>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void handleSavePin();
                  }}
                  className="flex-1 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  Save Pin Offline
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftPinCoords(null);
                    setPinMode(false);
                  }}
                  className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : selected?.type === 'incident' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-200">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {selected.item.sosId ?? 'INCIDENT'} · {selected.item.priority.level}
                </span>
                <span className="font-mono text-xs text-cyan-300">
                  Score {selected.item.priority.score}
                </span>
              </div>
              <h3 className="text-base font-bold text-white">{selected.item.title}</h3>
              <p className="text-xs text-slate-300">{selected.item.description}</p>
              {selected.item.coordinates && (
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 font-mono text-xs text-slate-300">
                  <div>
                    GPS: {selected.item.coordinates.lat}, {selected.item.coordinates.lng}
                  </div>
                  <div className="mt-1 text-cyan-300">
                    Distance from focus:{' '}
                    {calculateDistanceKm(
                      referenceLat,
                      referenceLng,
                      selected.item.coordinates.lat,
                      selected.item.coordinates.lng,
                    )}{' '}
                    km{' '}
                    {calculateBearingCardinal(
                      referenceLat,
                      referenceLng,
                      selected.item.coordinates.lat,
                      selected.item.coordinates.lng,
                    )}
                  </div>
                </div>
              )}
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onGoToControlRoom}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  Dispatch Rescue Team in Control Room
                </button>
                <button
                  type="button"
                  onClick={() => onInspectTimeline(selected.item.uuid)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/40"
                >
                  <History className="h-3.5 w-3.5" />
                  Inspect Audit Timeline
                </button>
                {selected.item.coordinates && (
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${selected.item.coordinates.lat}&mlon=${selected.item.coordinates.lng}#map=16/${selected.item.coordinates.lat}/${selected.item.coordinates.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-400 hover:text-cyan-300"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open in OpenStreetMap (Online)
                  </a>
                )}
              </div>
            </div>
          ) : selected?.type === 'team' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-cyan-300">
                  {selected.item.callsign}
                </span>
                <span
                  className={`rounded border px-2 py-0.5 text-[11px] font-bold uppercase ${
                    selected.item.status === 'available'
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                      : selected.item.status === 'on_the_way'
                        ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                        : 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                  }`}
                >
                  {selected.item.status.replace('_', ' ')}
                </span>
              </div>
              <h3 className="text-base font-bold text-white">{selected.item.name}</h3>
              <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-300">
                <div>Specialty: {selected.item.specialty.toUpperCase()}</div>
                <div>Personnel: {selected.item.personnelCount} responders</div>
                <div>Equipment: {selected.item.equipmentSummary}</div>
                <div>
                  Radio: <span className="font-mono text-cyan-300">{selected.item.radioFrequencyMhz} MHz</span>
                </div>
                {selected.item.etaMinutes !== null && (
                  <div className="font-semibold text-amber-300">
                    ETA: {selected.item.etaMinutes} min
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onGoToControlRoom}
                className="w-full rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
              >
                Manage Dispatch in Control Room
              </button>
            </div>
          ) : selected?.type === 'marker' ? (
            <div className="space-y-3">
              <span
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-bold uppercase ${
                  MARKER_META[selected.item.kind].bgBadge
                }`}
              >
                {selected.item.kind === 'medical_camp' ? (
                  <Cross className="h-3 w-3" />
                ) : selected.item.kind === 'hazard' ? (
                  <AlertOctagon className="h-3 w-3" />
                ) : selected.item.kind === 'supply_depot' ? (
                  <Package className="h-3 w-3" />
                ) : selected.item.kind === 'control_room' ? (
                  <Radio className="h-3 w-3" />
                ) : selected.item.kind === 'helipad' ? (
                  <Flame className="h-3 w-3" />
                ) : (
                  <MapPin className="h-3 w-3" />
                )}
                {MARKER_META[selected.item.kind].label}
              </span>
              <h3 className="text-base font-bold text-white">{selected.item.label}</h3>
              <p className="text-xs text-slate-300">{selected.item.description}</p>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 font-mono text-xs text-slate-300">
                <div>Status: {selected.item.capacityOrStatus}</div>
                <div className="mt-1">
                  GPS: {selected.item.lat}, {selected.item.lng}
                </div>
                <div className="mt-1 text-cyan-300">
                  Distance:{' '}
                  {calculateDistanceKm(
                    referenceLat,
                    referenceLng,
                    selected.item.lat,
                    selected.item.lng,
                  )}{' '}
                  km{' '}
                  {calculateBearingCardinal(
                    referenceLat,
                    referenceLng,
                    selected.item.lat,
                    selected.item.lng,
                  )}
                </div>
              </div>
              {selected.item.userCreated && (
                <button
                  type="button"
                  onClick={() => {
                    void handleDeleteMarker(selected.item);
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Custom Pin
                </button>
              )}
            </div>
          ) : (
            <div className="flex h-full flex-col justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-6 text-center text-xs text-slate-400">
              <MapPin className="mx-auto mb-2 h-6 w-6 text-cyan-400" />
              <p className="font-semibold text-slate-200">Map Marker Inspector</p>
              <p className="mt-1">
                Click any SOS beacon, rescue team, shelter, or hazard on the map to view GPS
                coordinates, distance, bearing, and dispatch options.
              </p>
              {pinMode && (
                <p className="mt-2 font-semibold text-amber-300">
                  Pin Mode Active: Click anywhere on the map canvas to set coordinates.
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
