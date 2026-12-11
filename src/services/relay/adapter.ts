import type {
  MeshEdge,
  MeshNode,
  MeshNodeSignalState,
  RelayPacket,
} from '../../types/relay';

export interface HopTransmissionResult {
  accepted: boolean;
  reason?: string;
}

/**
 * Transport abstraction for RescueMesh peer-to-peer store-and-forward relaying.
 * Allows swapping the browser Bluetooth simulator with a native Android BLE /
 * Nearby Connections bridge without altering relay business logic.
 */
export interface RelayTransportAdapter {
  readonly adapterId: string;
  readonly isSimulated: boolean;
  getNodes(): MeshNode[];
  getEdges(): MeshEdge[];
  setNodeSignal(nodeId: string, signal: MeshNodeSignalState): void;
  findNextHop(packet: RelayPacket): string | null;
  transmitHop(packet: RelayPacket, nextNodeId: string): Promise<HopTransmissionResult>;
}
