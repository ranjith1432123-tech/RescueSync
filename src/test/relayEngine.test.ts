import { afterEach, describe, expect, it } from 'vitest';
import { ResqDatabase } from '../db/resqDb';
import { createIncidentReport } from '../services/incidentService';
import type { RelayTransportAdapter } from '../services/relay/adapter';
import {
  DuplicateRelayMessageError,
  enqueueRelayPacket,
  stepForwardRelayPacket,
} from '../services/relay/relayEngine';
import { SimulatedBluetoothRelayAdapter } from '../services/relay/simulatedAdapter';

const openDbs: ResqDatabase[] = [];

function makeTestDb(): ResqDatabase {
  const db = new ResqDatabase(`test_relay_${Math.random().toString(36).slice(2)}`);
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

describe('RescueMesh Store-and-Forward Relay Engine', () => {
  it('rejects duplicate message IDs in the relay queue', async () => {
    const db = makeTestDb();
    await enqueueRelayPacket(db, {
      messageId: 'msg-dup-1',
      incidentUuid: 'inc-1',
      title: 'Bridge washed out',
      priorityLevel: 'HIGH',
      senderDeviceId: 'VOL-PHONE-A',
    });

    await expect(
      enqueueRelayPacket(db, {
        messageId: 'msg-dup-1',
        incidentUuid: 'inc-1',
        title: 'Bridge washed out',
        priorityLevel: 'HIGH',
        senderDeviceId: 'VOL-PHONE-A',
      }),
    ).rejects.toBeInstanceOf(DuplicateRelayMessageError);
  });

  it('forwards multi-hop packets to RescueSync server with ACKs and timeline audit', async () => {
    const db = makeTestDb();
    const adapter = new SimulatedBluetoothRelayAdapter();
    const report = await createIncidentReport(db, {
      isSos: true,
      category: 'trapped',
      title: 'SOS: Trapped Persons',
      description: 'Family stranded on roof in Sector 5.',
      affectedPeople: 4,
      lifeThreatening: true,
      coordinates: null,
      reporterId: 'VOL-PHONE-A',
      reporterLocale: 'kn',
    });

    let pkt = await enqueueRelayPacket(db, {
      incidentUuid: report.uuid,
      title: report.title,
      priorityLevel: report.priority.level,
      senderDeviceId: 'VOL-PHONE-A',
      targetNodeId: 'RESQ-SERVER',
    });

    for (let i = 0; i < 6 && pkt.status !== 'acknowledged'; i += 1) {
      pkt = await stepForwardRelayPacket(db, adapter, pkt.messageId);
    }

    expect(pkt.status).toBe('acknowledged');
    expect(pkt.currentNodeId).toBe('RESQ-SERVER');
    expect(pkt.hopCount).toBe(4);
    expect(pkt.relayDeviceIds).toEqual([
      'VOL-PHONE-A',
      'BT-RELAY-1',
      'LORA-GW-1',
      'NET-GW-1',
      'RESQ-SERVER',
    ]);
    expect(pkt.ackedByNodeIds).toContain('RESQ-SERVER');

    const events = await db.activityEvents
      .where('incidentUuid')
      .equals(report.uuid)
      .toArray();
    const relayEvent = events.find((e) => e.eventType === 'RELAY_RECEIVED');
    expect(relayEvent).toBeDefined();
    expect(relayEvent?.summary).toContain('[SIMULATED]');
  });

  it('reroutes around offline relay nodes and fails cleanly if gateway is unreachable', async () => {
    const db = makeTestDb();
    const adapter = new SimulatedBluetoothRelayAdapter();
    adapter.setNodeSignal('BT-RELAY-1', 'offline');

    let pkt = await enqueueRelayPacket(db, {
      incidentUuid: 'inc-reroute',
      title: 'Medical support needed',
      priorityLevel: 'HIGH',
      senderDeviceId: 'VOL-PHONE-A',
    });

    for (let i = 0; i < 6 && pkt.status !== 'acknowledged'; i += 1) {
      pkt = await stepForwardRelayPacket(db, adapter, pkt.messageId);
    }

    expect(pkt.status).toBe('acknowledged');
    expect(pkt.relayDeviceIds).not.toContain('BT-RELAY-1');
    expect(pkt.relayDeviceIds).toContain('BT-RELAY-2');

    // Now break backhaul gateway and confirm failure is reported honestly
    adapter.setNodeSignal('NET-GW-1', 'offline');
    const pkt2 = await enqueueRelayPacket(db, {
      incidentUuid: 'inc-blocked',
      title: 'Isolated zone alert',
      priorityLevel: 'HIGH',
      senderDeviceId: 'VOL-PHONE-B',
    });
    const failed = await stepForwardRelayPacket(db, adapter, pkt2.messageId);
    expect(failed.status).toBe('failed');
    expect(failed.lastError).toContain('No reachable active path');
  });

  it('prevents forwarding loops and enforces TTL expiry', async () => {
    const db = makeTestDb();
    const loopingAdapter: RelayTransportAdapter = {
      adapterId: 'loop-test',
      isSimulated: true,
      getNodes: () => [],
      getEdges: () => [],
      setNodeSignal: () => {},
      // Malicious/buggy next-hop returning sender node already in relayDeviceIds
      findNextHop: () => 'VOL-PHONE-A',
      transmitHop: async () => ({ accepted: true }),
    };

    const t0 = new Date('2026-12-11T09:00:00.000Z');
    const pkt = await enqueueRelayPacket(db, {
      incidentUuid: 'inc-loop',
      title: 'Loop check',
      priorityLevel: 'MEDIUM',
      senderDeviceId: 'VOL-PHONE-A',
      ttlMs: 60000,
      now: t0,
    });

    const loopStopped = await stepForwardRelayPacket(db, loopingAdapter, pkt.messageId, t0);
    expect(loopStopped.status).toBe('failed');
    expect(loopStopped.lastError).toContain('Forwarding loop blocked');

    const pktExp = await enqueueRelayPacket(db, {
      incidentUuid: 'inc-exp',
      title: 'Expiry check',
      priorityLevel: 'LOW',
      senderDeviceId: 'VOL-PHONE-A',
      ttlMs: 1000,
      now: t0,
    });
    const expired = await stepForwardRelayPacket(
      db,
      new SimulatedBluetoothRelayAdapter(),
      pktExp.messageId,
      new Date('2026-12-11T09:05:00.000Z'),
    );
    expect(expired.status).toBe('expired');
  });
});
