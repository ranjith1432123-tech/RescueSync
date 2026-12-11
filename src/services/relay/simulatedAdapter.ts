import type {
  MeshEdge,
  MeshNode,
  MeshNodeSignalState,
  RelayPacket,
} from '../../types/relay';
import type { HopTransmissionResult, RelayTransportAdapter } from './adapter';

const INITIAL_NODES: readonly MeshNode[] = [
  {
    id: 'VOL-PHONE-A',
    label: 'Volunteer Phone A',
    kind: 'volunteer_phone',
    signal: 'online',
    batteryPct: 84,
    x: 95,
    y: 105,
    simulated: true,
  },
  {
    id: 'VOL-PHONE-B',
    label: 'Volunteer Phone B',
    kind: 'volunteer_phone',
    signal: 'online',
    batteryPct: 68,
    x: 95,
    y: 275,
    simulated: true,
  },
  {
    id: 'BT-RELAY-1',
    label: 'Bluetooth Relay 1',
    kind: 'bluetooth_relay',
    signal: 'online',
    batteryPct: 91,
    x: 285,
    y: 105,
    simulated: true,
  },
  {
    id: 'BT-RELAY-2',
    label: 'Bluetooth Relay 2',
    kind: 'bluetooth_relay',
    signal: 'weak',
    batteryPct: 57,
    x: 285,
    y: 275,
    simulated: true,
  },
  {
    id: 'LORA-GW-1',
    label: 'LoRa Gateway',
    kind: 'lora_gateway',
    signal: 'online',
    batteryPct: 96,
    x: 475,
    y: 190,
    simulated: true,
  },
  {
    id: 'NET-GW-1',
    label: 'Internet Gateway',
    kind: 'internet_gateway',
    signal: 'online',
    batteryPct: null,
    x: 655,
    y: 190,
    simulated: true,
  },
  {
    id: 'RESQ-SERVER',
    label: 'RescueSync Server',
    kind: 'rescuesync_server',
    signal: 'online',
    batteryPct: null,
    x: 825,
    y: 190,
    simulated: true,
  },
];

const MESH_EDGES: readonly MeshEdge[] = [
  { from: 'VOL-PHONE-A', to: 'BT-RELAY-1', transport: 'ble', latencyMs: 120 },
  { from: 'VOL-PHONE-B', to: 'BT-RELAY-2', transport: 'ble', latencyMs: 160 },
  { from: 'VOL-PHONE-A', to: 'VOL-PHONE-B', transport: 'ble', latencyMs: 190 },
  { from: 'BT-RELAY-1', to: 'BT-RELAY-2', transport: 'ble', latencyMs: 140 },
  { from: 'BT-RELAY-1', to: 'LORA-GW-1', transport: 'lora', latencyMs: 260 },
  { from: 'BT-RELAY-2', to: 'LORA-GW-1', transport: 'lora', latencyMs: 280 },
  { from: 'LORA-GW-1', to: 'NET-GW-1', transport: 'backhaul', latencyMs: 110 },
  { from: 'NET-GW-1', to: 'RESQ-SERVER', transport: 'backhaul', latencyMs: 80 },
];

/**
 * Browser-based Bluetooth/LoRa mesh simulator.
 * Explicitly marked `isSimulated = true` so the UI never claims real BLE transport.
 */
export class SimulatedBluetoothRelayAdapter implements RelayTransportAdapter {
  readonly adapterId = 'simulated-ble-mesh-v1';
  readonly isSimulated = true;
  private nodes: Map<string, MeshNode>;
  private readonly edges: MeshEdge[];

  constructor() {
    this.nodes = new Map(INITIAL_NODES.map((n) => [n.id, { ...n }]));
    this.edges = MESH_EDGES.map((e) => ({ ...e }));
  }

  getNodes(): MeshNode[] {
    return Array.from(this.nodes.values()).map((n) => ({ ...n }));
  }

  getEdges(): MeshEdge[] {
    return this.edges.map((e) => ({ ...e }));
  }

  setNodeSignal(nodeId: string, signal: MeshNodeSignalState): void {
    const existing = this.nodes.get(nodeId);
    if (!existing) {
      return;
    }
    this.nodes.set(nodeId, { ...existing, signal });
  }

  /**
   * Computes the next loop-free hop toward `packet.targetNodeId` over active nodes.
   */
  findNextHop(packet: RelayPacket): string | null {
    const startId = packet.currentNodeId;
    const targetId = packet.targetNodeId;
    if (startId === targetId) {
      return null;
    }

    const startNode = this.nodes.get(startId);
    const targetNode = this.nodes.get(targetId);
    if (!startNode || startNode.signal === 'offline' || !targetNode || targetNode.signal === 'offline') {
      return null;
    }

    const visitedInPacket = new Set<string>(packet.relayDeviceIds);
    const queue: string[][] = [[startId]];
    const bfsSeen = new Set<string>([startId]);

    while (queue.length > 0) {
      const path = queue.shift()!;
      const tail = path[path.length - 1];
      if (tail === targetId && path.length >= 2) {
        return path[1];
      }

      const neighbors = this.getActiveNeighbors(tail);
      for (const nextId of neighbors) {
        if (bfsSeen.has(nextId)) {
          continue;
        }
        // Prevent forwarding loops through nodes already present in the packet path
        if (nextId !== targetId && visitedInPacket.has(nextId)) {
          continue;
        }
        bfsSeen.add(nextId);
        queue.push([...path, nextId]);
      }
    }

    return null;
  }

  async transmitHop(
    packet: RelayPacket,
    nextNodeId: string,
  ): Promise<HopTransmissionResult> {
    const nextNode = this.nodes.get(nextNodeId);
    if (!nextNode) {
      return { accepted: false, reason: `Unknown relay node ${nextNodeId}` };
    }
    if (nextNode.signal === 'offline') {
      return { accepted: false, reason: `Relay node ${nextNodeId} is offline` };
    }
    if (packet.relayDeviceIds.includes(nextNodeId)) {
      return {
        accepted: false,
        reason: `Loop prevented: ${nextNodeId} already relayed ${packet.messageId}`,
      };
    }

    return { accepted: true };
  }

  private getActiveNeighbors(nodeId: string): string[] {
    const neighbors: string[] = [];
    for (const edge of this.edges) {
      const candidate =
        edge.from === nodeId ? edge.to : edge.to === nodeId ? edge.from : null;
      if (!candidate) continue;
      const node = this.nodes.get(candidate);
      if (node && node.signal !== 'offline') {
        neighbors.push(candidate);
      }
    }
    return neighbors;
  }
}
