import {
  Activity,
  AlertTriangle,
  Bluetooth,
  CheckCircle2,
  Cpu,
  Play,
  Radio,
  Router,
  Send,
  Server,
  Smartphone,
  StepForward,
  Wifi,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ResqDatabase } from '../db/resqDb';
import { SimulatedBluetoothRelayAdapter } from '../services/relay/simulatedAdapter';
import {
  enqueueRelayPacket,
  pruneExpiredRelayPackets,
  stepForwardRelayPacket,
} from '../services/relay/relayEngine';
import type { IncidentReport } from '../types/incident';
import type {
  MeshNode,
  MeshNodeKind,
  MeshNodeSignalState,
  RelayPacket,
} from '../types/relay';
import { useToast } from './ui/useToast';

interface RescueMeshPanelProps {
  db: ResqDatabase;
  reports: IncidentReport[];
  relayPackets: RelayPacket[];
}

const NODE_COLORS: Record<MeshNodeKind, { stroke: string; fill: string; badge: string }> = {
  volunteer_phone: {
    stroke: '#22d3ee',
    fill: 'rgba(34, 211, 238, 0.16)',
    badge: 'text-cyan-300 border-cyan-500/40 bg-cyan-500/15',
  },
  bluetooth_relay: {
    stroke: '#a78bfa',
    fill: 'rgba(139, 92, 246, 0.18)',
    badge: 'text-violet-300 border-violet-500/40 bg-violet-500/15',
  },
  lora_gateway: {
    stroke: '#f59e0b',
    fill: 'rgba(245, 158, 11, 0.16)',
    badge: 'text-amber-300 border-amber-500/40 bg-amber-500/15',
  },
  internet_gateway: {
    stroke: '#38bdf8',
    fill: 'rgba(56, 189, 248, 0.16)',
    badge: 'text-sky-300 border-sky-500/40 bg-sky-500/15',
  },
  rescuesync_server: {
    stroke: '#10b981',
    fill: 'rgba(16, 185, 129, 0.18)',
    badge: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/15',
  },
};

function MeshNodeIcon({ kind }: { kind: MeshNodeKind }) {
  switch (kind) {
    case 'volunteer_phone':
      return <Smartphone className="h-3.5 w-3.5" />;
    case 'bluetooth_relay':
      return <Bluetooth className="h-3.5 w-3.5" />;
    case 'lora_gateway':
      return <Radio className="h-3.5 w-3.5" />;
    case 'internet_gateway':
      return <Router className="h-3.5 w-3.5" />;
    case 'rescuesync_server':
      return <Server className="h-3.5 w-3.5" />;
  }
}

export function RescueMeshPanel({
  db,
  reports,
  relayPackets,
}: RescueMeshPanelProps) {
  const { pushToast } = useToast();
  const [adapter] = useState(() => new SimulatedBluetoothRelayAdapter());
  const [nodes, setNodes] = useState(() => adapter.getNodes());
  const [edges] = useState(() => adapter.getEdges());

  const [selectedNodeId, setSelectedNodeId] = useState<string>('BT-RELAY-1');
  const [senderNodeId, setSenderNodeId] = useState<'VOL-PHONE-A' | 'VOL-PHONE-B'>('VOL-PHONE-A');
  const [selectedIncidentUuid, setSelectedIncidentUuid] = useState<string>(
    reports[0]?.uuid ?? '',
  );
  const [isAutoRelaying, setIsAutoRelaying] = useState(false);

  const nodeMap = useMemo(() => {
    const map = new Map<string, MeshNode>();
    for (const n of nodes) map.set(n.id, n);
    return map;
  }, [nodes]);

  const selectedNode = nodeMap.get(selectedNodeId) ?? nodes[0];
  const activePacket =
    relayPackets.find(
      (p) => p.status === 'forwarding' || p.status === 'queued',
    ) ?? relayPackets[0] ?? null;

  const activeEdgeSet = useMemo(() => {
    const set = new Set<string>();
    if (!activePacket) return set;
    const path = activePacket.relayDeviceIds;
    for (let i = 0; i < path.length - 1; i += 1) {
      set.add(`${path[i]}->${path[i + 1]}`);
      set.add(`${path[i + 1]}->${path[i]}`);
    }
    return set;
  }, [activePacket]);

  const handleSetSignal = (nodeId: string, signal: MeshNodeSignalState) => {
    adapter.setNodeSignal(nodeId, signal);
    setNodes(adapter.getNodes());
    pushToast({
      title: `${nodeId} set to ${signal.toUpperCase()} (Simulated)`,
      description: 'Mesh routing updates dynamically on next relay hop.',
      variant: signal === 'offline' ? 'warning' : 'info',
    });
  };

  const handleEnqueuePacket = async () => {
    const chosenReport =
      reports.find((r) => r.uuid === selectedIncidentUuid) ?? reports[0] ?? null;

    const packet = await enqueueRelayPacket(db, {
      incidentUuid: chosenReport ? chosenReport.uuid : `SIM-TEST-${Date.now()}`,
      title: chosenReport
        ? chosenReport.title
        : 'Simulated Mesh Distress Beacon',
      priorityLevel: chosenReport ? chosenReport.priority.level : 'HIGH',
      senderDeviceId: senderNodeId,
      targetNodeId: 'RESQ-SERVER',
      simulated: true,
    });

    pushToast({
      title: `Queued packet ${packet.messageId.slice(0, 8)}…`,
      description: `Origin: ${senderNodeId} · Waiting for Bluetooth relay hop`,
      variant: 'info',
    });
    return packet;
  };

  const handleStepPacket = async (messageId: string) => {
    const updated = await stepForwardRelayPacket(db, adapter, messageId);
    if (updated.status === 'acknowledged') {
      pushToast({
        title: 'Mesh packet acknowledged (SIMULATED)',
        description: `Path: ${updated.relayDeviceIds.join(' → ')} (${updated.hopCount} hops)`,
        variant: 'success',
      });
    } else if (updated.status === 'failed' || updated.status === 'expired') {
      pushToast({
        title: `Relay ${updated.status}`,
        description: updated.lastError ?? 'No reachable path.',
        variant: 'error',
      });
    }
    return updated;
  };

  const handleAutoRelayLatest = async () => {
    if (isAutoRelaying) return;
    setIsAutoRelaying(true);
    try {
      let target =
        relayPackets.find((p) => p.status === 'queued' || p.status === 'forwarding') ??
        null;
      if (!target) {
        target = await handleEnqueuePacket();
      }

      let current = target;
      for (let step = 0; step < current.maxHops; step += 1) {
        await new Promise((resolve) => setTimeout(resolve, 450));
        current = await handleStepPacket(current.messageId);
        if (
          current.status === 'acknowledged' ||
          current.status === 'failed' ||
          current.status === 'expired'
        ) {
          break;
        }
      }
    } finally {
      setIsAutoRelaying(false);
    }
  };

  const selectedNodePackets = relayPackets.filter(
    (p) => p.currentNodeId === selectedNode.id || p.relayDeviceIds.includes(selectedNode.id),
  );

  const lastHopSegment = useMemo(() => {
    if (!activePacket || activePacket.relayDeviceIds.length < 2) return null;
    const len = activePacket.relayDeviceIds.length;
    const fromNode = nodeMap.get(activePacket.relayDeviceIds[len - 2]);
    const toNode = nodeMap.get(activePacket.relayDeviceIds[len - 1]);
    if (!fromNode || !toNode) return null;
    return { fromNode, toNode };
  }, [activePacket, nodeMap]);

  return (
    <div className="space-y-6 text-left">
      {/* Explicit Simulator Disclosure Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-500/40 bg-violet-950/35 px-4 py-3 text-xs text-violet-100">
        <div className="flex items-center gap-2.5">
          <Bluetooth className="h-4 w-4 shrink-0 text-violet-300" />
          <span>
            <strong className="uppercase tracking-wide text-violet-200">
              SIMULATED BLUETOOTH MESH RELAY:
            </strong>{' '}
            Browser prototype using <code className="text-cyan-300">{adapter.adapterId}</code>.
            Real Bluetooth / BLE hardware is not connected; the clean{' '}
            <code className="text-cyan-300">RelayTransportAdapter</code> interface supports future
            Android native BLE integration.
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            void pruneExpiredRelayPackets(db).then((count) => {
              pushToast({
                title: `Pruned ${count} expired packet(s)`,
                variant: 'info',
              });
            });
          }}
          className="rounded-lg border border-violet-400/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
        >
          Check TTL Expiry
        </button>
      </div>

      {/* Dispatch Controls */}
      <section className="glass-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-[220px] flex-1 text-xs font-semibold text-slate-300">
            Incident Report Payload
            <select
              value={selectedIncidentUuid}
              onChange={(e) => setSelectedIncidentUuid(e.target.value)}
              className="mt-1.5 block w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              {reports.length === 0 ? (
                <option value="">Simulated Mesh Distress Test Packet</option>
              ) : (
                reports.map((r) => (
                  <option key={r.uuid} value={r.uuid}>
                    {r.sosId ? `${r.sosId} · ` : ''}
                    {r.title.slice(0, 48)} ({r.priority.level})
                  </option>
                ))
              )}
            </select>
          </label>

          <label className="text-xs font-semibold text-slate-300">
            Sender Node (Simulated)
            <select
              value={senderNodeId}
              onChange={(e) =>
                setSenderNodeId(e.target.value as 'VOL-PHONE-A' | 'VOL-PHONE-B')
              }
              className="mt-1.5 block rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
            >
              <option value="VOL-PHONE-A">VOL-PHONE-A</option>
              <option value="VOL-PHONE-B">VOL-PHONE-B</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => {
              void handleEnqueuePacket();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
          >
            <Send className="h-3.5 w-3.5" />
            Queue Mesh Packet
          </button>

          <button
            type="button"
            disabled={isAutoRelaying}
            onClick={() => {
              void handleAutoRelayLatest();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/50 bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-500 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {isAutoRelaying ? 'Relaying Hops...' : 'Auto-Relay Across Mesh'}
          </button>
        </div>
      </section>

      {/* Topology SVG + Node Inspector */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="glass-panel-elevated rounded-2xl p-4 sm:p-5 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-white">
                RescueMesh Store-and-Forward Topology (SIMULATED)
              </h2>
              <p className="text-xs text-slate-400">
                Click any node to inspect its queue or toggle its signal offline to test
                loop-free rerouting.
              </p>
            </div>
            {activePacket && (
              <span className="rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] text-cyan-200">
                Path ({activePacket.hopCount} hops): {activePacket.relayDeviceIds.join(' → ')}
              </span>
            )}
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#050914] p-2">
            <svg
              viewBox="0 0 920 370"
              className="h-auto min-w-[640px] w-full"
              role="img"
              aria-label="Simulated RescueMesh Bluetooth and LoRa network topology"
            >
              {/* Edges */}
              {edges.map((edge) => {
                const a = nodeMap.get(edge.from);
                const b = nodeMap.get(edge.to);
                if (!a || !b) return null;
                const linkDown = a.signal === 'offline' || b.signal === 'offline';
                const isTraversed =
                  activeEdgeSet.has(`${edge.from}->${edge.to}`);
                const strokeColor = linkDown
                  ? '#334155'
                  : isTraversed
                    ? '#22d3ee'
                    : edge.transport === 'ble'
                      ? '#8b5cf6'
                      : edge.transport === 'lora'
                        ? '#f59e0b'
                        : '#10b981';

                return (
                  <g key={`${edge.from}-${edge.to}`}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={strokeColor}
                      strokeWidth={isTraversed ? 3.5 : 2}
                      strokeDasharray={
                        linkDown
                          ? '4 6'
                          : edge.transport === 'ble'
                            ? '6 4'
                            : undefined
                      }
                      strokeOpacity={linkDown ? 0.35 : isTraversed ? 0.95 : 0.45}
                    />
                    <text
                      x={(a.x + b.x) / 2}
                      y={(a.y + b.y) / 2 - 7}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {edge.transport.toUpperCase()}
                    </text>
                  </g>
                );
              })}

              {/* Animated travelling packet along latest hop */}
              {lastHopSegment && (
                <circle r="7" fill="#22d3ee" stroke="#ffffff" strokeWidth="2">
                  <animateMotion
                    dur="1.2s"
                    repeatCount="indefinite"
                    path={`M ${lastHopSegment.fromNode.x} ${lastHopSegment.fromNode.y} L ${lastHopSegment.toNode.x} ${lastHopSegment.toNode.y}`}
                  />
                </circle>
              )}

              {/* Nodes */}
              {nodes.map((node) => {
                const palette = NODE_COLORS[node.kind];
                const isSelected = node.id === selectedNode.id;
                const isOffline = node.signal === 'offline';
                const isWeak = node.signal === 'weak';
                const isPacketHere = activePacket?.currentNodeId === node.id;

                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onClick={() => setSelectedNodeId(node.id)}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label={`${node.label}, status ${node.signal}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedNodeId(node.id);
                      }
                    }}
                  >
                    {isSelected && (
                      <circle
                        r="34"
                        fill="none"
                        stroke="#22d3ee"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                    )}
                    {isPacketHere && (
                      <circle
                        r="30"
                        fill="none"
                        stroke="#f43f5e"
                        strokeWidth="2.5"
                      />
                    )}
                    <circle
                      r="25"
                      fill={isOffline ? 'rgba(30, 41, 59, 0.8)' : palette.fill}
                      stroke={isOffline ? '#64748b' : palette.stroke}
                      strokeWidth="2.5"
                    />
                    <text
                      y="4"
                      textAnchor="middle"
                      fill={isOffline ? '#94a3b8' : '#f8fafc'}
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      {node.kind === 'volunteer_phone'
                        ? 'PHONE'
                        : node.kind === 'bluetooth_relay'
                          ? 'BLE'
                          : node.kind === 'lora_gateway'
                            ? 'LoRa'
                            : node.kind === 'internet_gateway'
                              ? 'NET'
                              : 'SRV'}
                    </text>

                    {/* Signal status dot */}
                    <circle
                      cx="18"
                      cy="-18"
                      r="5.5"
                      fill={
                        isOffline ? '#f43f5e' : isWeak ? '#f59e0b' : '#10b981'
                      }
                      stroke="#050914"
                      strokeWidth="1.5"
                    />

                    <text
                      y="43"
                      textAnchor="middle"
                      fill="#e2e8f0"
                      fontSize="11"
                      fontWeight="600"
                    >
                      {node.label}
                    </text>
                    <text
                      y="56"
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="9.5"
                      fontFamily="monospace"
                    >
                      {node.id} · {node.signal.toUpperCase()}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Node Inspector */}
        <section className="glass-panel rounded-2xl p-5 lg:col-span-4">
          {(() => {
            const palette = NODE_COLORS[selectedNode.kind];
            return (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${palette.badge}`}
                    >
                      <MeshNodeIcon kind={selectedNode.kind} />
                      {selectedNode.kind.replace('_', ' ').toUpperCase()}
                    </span>
                    <h3 className="mt-2 text-base font-bold text-white">
                      {selectedNode.label}
                    </h3>
                    <p className="font-mono text-xs text-slate-400">
                      {selectedNode.id} · SIMULATED NODE
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                    <div className="text-slate-400">Signal State</div>
                    <div className="mt-1 font-bold uppercase text-white">
                      {selectedNode.signal}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                    <div className="text-slate-400">Battery</div>
                    <div className="mt-1 font-mono font-bold text-white">
                      {selectedNode.batteryPct !== null
                        ? `${selectedNode.batteryPct}%`
                        : 'Mains Power'}
                    </div>
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Simulate Node Connectivity
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['online', 'weak', 'offline'] as const).map((sig) => (
                      <button
                        key={sig}
                        type="button"
                        onClick={() => handleSetSignal(selectedNode.id, sig)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold uppercase transition focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
                          selectedNode.signal === sig
                            ? sig === 'offline'
                              ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                              : sig === 'weak'
                                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                                : 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                            : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
                        }`}
                      >
                        {sig}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                      Node Relay History
                    </span>
                    <span className="font-mono text-cyan-300">
                      {selectedNodePackets.length} packet(s)
                    </span>
                  </div>
                  {selectedNodePackets.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">
                      No packets routed through this node yet.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {selectedNodePackets.slice(0, 4).map((pkt) => (
                        <li
                          key={pkt.messageId}
                          className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5"
                        >
                          <span className="truncate font-mono text-[11px] text-slate-200">
                            {pkt.messageId.slice(0, 8)} · {pkt.status}
                          </span>
                          <span className="font-mono text-[10px] text-cyan-300">
                            {pkt.hopCount} hops
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            );
          })()}
        </section>
      </div>

      {/* Store-and-Forward Relay Queue */}
      <section className="glass-panel rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white">
              Store-and-Forward Relay Queue ({relayPackets.length})
            </h3>
            <p className="text-xs text-slate-400">
              Tracks unique message IDs, hop counts, expiry TTL, loop prevention, and ACKs.
            </p>
          </div>
          <Wifi className="h-4 w-4 text-violet-400" />
        </div>

        {relayPackets.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-700 bg-slate-950/40 p-6 text-center text-xs text-slate-400">
            No mesh packets queued yet. Click &ldquo;Queue Mesh Packet&rdquo; or
            &ldquo;Auto-Relay Across Mesh&rdquo; above.
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            {relayPackets.map((pkt) => (
              <div
                key={pkt.messageId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-violet-200">
                      {pkt.messageId.slice(0, 8)}…
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-bold uppercase ${
                        pkt.status === 'acknowledged'
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                          : pkt.status === 'failed' || pkt.status === 'expired'
                            ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                            : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                      }`}
                    >
                      {pkt.status === 'acknowledged' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : pkt.status === 'failed' || pkt.status === 'expired' ? (
                        <XCircle className="h-3 w-3" />
                      ) : (
                        <Activity className="h-3 w-3" />
                      )}
                      {pkt.status}
                    </span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                      SIMULATED
                    </span>
                    <span className="font-mono text-[11px] text-slate-400">
                      Hops: {pkt.hopCount}/{pkt.maxHops}
                    </span>
                  </div>

                  <p className="text-xs font-semibold text-white">{pkt.title}</p>
                  <p className="font-mono text-[11px] text-cyan-300">
                    Path: {pkt.relayDeviceIds.join(' → ')}
                  </p>
                  <p className="font-mono text-[10px] text-slate-400">
                    ACKs: {pkt.ackedByNodeIds.length > 0 ? pkt.ackedByNodeIds.join(', ') : 'None yet'} ·
                    Expires: {pkt.expiresAt}
                  </p>
                  {pkt.lastError && (
                    <p className="flex items-center gap-1 text-xs text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      {pkt.lastError}
                    </p>
                  )}
                </div>

                {(pkt.status === 'queued' || pkt.status === 'forwarding' || pkt.status === 'failed') && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleStepPacket(pkt.messageId);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
                  >
                    <StepForward className="h-3.5 w-3.5" />
                    Step 1 Hop
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
