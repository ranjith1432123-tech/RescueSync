import { appendActivityEvent, type ResqDatabase } from '../../db/resqDb';
import type { PriorityLevel } from '../../types/priority';
import type { RelayPacket } from '../../types/relay';
import { generateUuid } from '../../utils/id';
import type { RelayTransportAdapter } from './adapter';

export class DuplicateRelayMessageError extends Error {
  readonly messageId: string;

  constructor(messageId: string) {
    super(`Duplicate relay message rejected: ${messageId} already exists in relay queue.`);
    this.name = 'DuplicateRelayMessageError';
    this.messageId = messageId;
  }
}

export interface EnqueueRelayInput {
  messageId?: string;
  incidentUuid: string;
  title: string;
  priorityLevel: PriorityLevel;
  senderDeviceId: string;
  targetNodeId?: string;
  ttlMs?: number;
  maxHops?: number;
  simulated?: boolean;
  now?: Date;
}

export async function enqueueRelayPacket(
  db: ResqDatabase,
  input: EnqueueRelayInput,
): Promise<RelayPacket> {
  const now = input.now ?? new Date();
  const messageId = input.messageId ?? generateUuid();
  const ttlMs = input.ttlMs ?? 15 * 60 * 1000;
  const maxHops = input.maxHops ?? 6;

  return db.transaction('rw', db.relayPackets, async () => {
    const existing = await db.relayPackets.get(messageId);
    if (existing) {
      throw new DuplicateRelayMessageError(messageId);
    }

    const packet: RelayPacket = {
      messageId,
      incidentUuid: input.incidentUuid,
      title: input.title,
      priorityLevel: input.priorityLevel,
      senderDeviceId: input.senderDeviceId,
      currentNodeId: input.senderDeviceId,
      targetNodeId: input.targetNodeId ?? 'RESQ-SERVER',
      relayDeviceIds: [input.senderDeviceId],
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + ttlMs).toISOString(),
      hopCount: 0,
      maxHops,
      status: 'queued',
      ackedByNodeIds: [],
      acknowledgedAt: null,
      lastError: null,
      simulated: input.simulated ?? true,
    };

    await db.relayPackets.add(packet);
    return packet;
  });
}

export async function stepForwardRelayPacket(
  db: ResqDatabase,
  adapter: RelayTransportAdapter,
  messageId: string,
  now: Date = new Date(),
): Promise<RelayPacket> {
  const packet = await db.relayPackets.get(messageId);
  if (!packet) {
    throw new Error(`Relay packet ${messageId} not found.`);
  }

  if (
    packet.status === 'acknowledged' ||
    packet.status === 'expired'
  ) {
    return packet;
  }

  if (Date.parse(packet.expiresAt) <= now.getTime()) {
    const expiredPacket: RelayPacket = {
      ...packet,
      status: 'expired',
      lastError: 'Packet TTL expired before reaching destination.',
    };
    await db.relayPackets.put(expiredPacket);
    return expiredPacket;
  }

  if (packet.hopCount >= packet.maxHops) {
    const failedPacket: RelayPacket = {
      ...packet,
      status: 'failed',
      lastError: `Hop limit reached (${packet.hopCount}/${packet.maxHops}); forwarding stopped.`,
    };
    await db.relayPackets.put(failedPacket);
    return failedPacket;
  }

  const nextNodeId = adapter.findNextHop(packet);
  if (!nextNodeId) {
    const failedPacket: RelayPacket = {
      ...packet,
      status: 'failed',
      lastError: `No reachable active path from ${packet.currentNodeId} to ${packet.targetNodeId}.`,
    };
    await db.relayPackets.put(failedPacket);
    return failedPacket;
  }

  // Loop-prevention safeguard
  if (packet.relayDeviceIds.includes(nextNodeId)) {
    const loopBlocked: RelayPacket = {
      ...packet,
      status: 'failed',
      lastError: `Forwarding loop blocked at ${nextNodeId}.`,
    };
    await db.relayPackets.put(loopBlocked);
    return loopBlocked;
  }

  const hopResult = await adapter.transmitHop(packet, nextNodeId);
  if (!hopResult.accepted) {
    const failedPacket: RelayPacket = {
      ...packet,
      status: 'failed',
      lastError: hopResult.reason ?? `Relay transmission rejected by ${nextNodeId}.`,
    };
    await db.relayPackets.put(failedPacket);
    return failedPacket;
  }

  const nextHopCount = packet.hopCount + 1;
  const updatedPath = [...packet.relayDeviceIds, nextNodeId];
  const updatedAcks = packet.ackedByNodeIds.includes(nextNodeId)
    ? packet.ackedByNodeIds
    : [...packet.ackedByNodeIds, nextNodeId];
  const reachedTarget = nextNodeId === packet.targetNodeId;
  const nowIso = now.toISOString();

  const updatedPacket: RelayPacket = {
    ...packet,
    currentNodeId: nextNodeId,
    relayDeviceIds: updatedPath,
    hopCount: nextHopCount,
    ackedByNodeIds: updatedAcks,
    status: reachedTarget ? 'acknowledged' : 'forwarding',
    acknowledgedAt: reachedTarget ? nowIso : null,
    lastError: null,
  };

  await db.relayPackets.put(updatedPacket);

  if (reachedTarget) {
    const linkedReport = await db.reports.get(packet.incidentUuid);
    if (linkedReport) {
      await appendActivityEvent(db, {
        id: generateUuid(),
        incidentUuid: packet.incidentUuid,
        eventType: 'RELAY_RECEIVED',
        actorId: adapter.adapterId,
        actorRole: 'relay',
        timestamp: nowIso,
        summary: `${adapter.isSimulated ? '[SIMULATED] ' : ''}Mesh relay delivered via ${nextHopCount} hop(s): ${updatedPath.join(' → ')}`,
        metadata: {
          messageId: packet.messageId,
          hopCount: nextHopCount,
          simulated: adapter.isSimulated,
        },
      });
    }
  }

  return updatedPacket;
}

export async function pruneExpiredRelayPackets(
  db: ResqDatabase,
  now: Date = new Date(),
): Promise<number> {
  const active = await db.relayPackets
    .where('status')
    .anyOf(['queued', 'forwarding', 'failed'])
    .toArray();
  let expiredCount = 0;

  for (const packet of active) {
    if (Date.parse(packet.expiresAt) <= now.getTime()) {
      await db.relayPackets.update(packet.messageId, {
        status: 'expired',
        lastError: 'Packet TTL expired.',
      });
      expiredCount += 1;
    }
  }
  return expiredCount;
}
