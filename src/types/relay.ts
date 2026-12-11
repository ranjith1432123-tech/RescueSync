export type MeshNodeKind =
  | 'volunteer_phone'
  | 'bluetooth_relay'
  | 'lora_gateway'
  | 'internet_gateway'
  | 'rescuesync_server';

export type MeshNodeSignalState = 'online' | 'weak' | 'offline';

export interface MeshNode {
  id: string;
  label: string;
  kind: MeshNodeKind;
  signal: MeshNodeSignalState;
  batteryPct: number | null;
  x: number;
  y: number;
  simulated: boolean;
}

export interface MeshEdge {
  from: string;
  to: string;
  transport: 'ble' | 'lora' | 'backhaul';
  latencyMs: number;
}

export type RelayDeliveryStatus =
  | 'queued'
  | 'forwarding'
  | 'delivered'
  | 'acknowledged'
  | 'expired'
  | 'failed';

export interface RelayPacket {
  messageId: string;
  incidentUuid: string;
  title: string;
  priorityLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  senderDeviceId: string;
  currentNodeId: string;
  targetNodeId: string;
  relayDeviceIds: string[];
  createdAt: string;
  expiresAt: string;
  hopCount: number;
  maxHops: number;
  status: RelayDeliveryStatus;
  ackedByNodeIds: string[];
  acknowledgedAt: string | null;
  lastError: string | null;
  simulated: boolean;
}
