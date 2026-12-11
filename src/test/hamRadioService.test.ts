import { afterEach, describe, expect, it } from 'vitest';
import { ResqDatabase } from '../db/resqDb';
import {
  encodeMorse,
  formatAprsPacket,
  logHamMessage,
} from '../services/hamRadioService';
import { createIncidentReport } from '../services/incidentService';

const openDbs: ResqDatabase[] = [];

function makeTestDb(): ResqDatabase {
  const db = new ResqDatabase(`test_ham_${Math.random().toString(36).slice(2)}`);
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

describe('HAM Radio Morse, APRS & Offline Net Logging', () => {
  it('encodes SOS and callsigns into valid ITU CW Morse code', () => {
    expect(encodeMorse('SOS')).toBe('... --- ...');
    expect(encodeMorse('VU2 SOS')).toBe('...- ..- ..--- / ... --- ...');
  });

  it('formats APRS position packets when GPS coordinates are provided', () => {
    const packet = formatAprsPacket({
      callsign: 'vu2resq',
      lat: 12.9716,
      lng: 77.5946,
      comment: 'FLOOD RESCUE NEEDED',
    });

    expect(packet).toContain('VU2RESQ>APRS,WIDE1-1,WIDE2-1:!');
    expect(packet).toContain('1258.30N/07735.68E#FLOOD RESCUE NEEDED');
  });

  it('persists HAM radio messages in IndexedDB and appends RELAY_RECEIVED audit event for linked incidents', async () => {
    const db = makeTestDb();
    const incident = await createIncidentReport(db, {
      isSos: true,
      category: 'flood',
      title: 'SOS: Flood Rescue',
      description: 'Water rising on ground floor',
      affectedPeople: 4,
      lifeThreatening: true,
      coordinates: {
        lat: 12.9716,
        lng: 77.5946,
        accuracyMeters: 15,
        capturedAt: '2026-12-11T08:00:00.000Z',
        source: 'gps',
      },
      reporterId: 'DEV-HAM-1',
      reporterLocale: 'en',
    });

    const msg = await logHamMessage(db, {
      direction: 'TX',
      callsign: 'VU2RESQ',
      frequencyMhz: 144.8,
      band: '2m',
      mode: 'APRS',
      priority: 'MAYDAY',
      message: 'Need swift water boat at Ward 4',
      locale: 'en',
      powerWatts: 50,
      linkedIncident: incident,
      simulated: true,
    });

    const stored = await db.hamMessages.get(msg.id);
    expect(stored).toBeDefined();
    expect(stored?.aprsPacket).toContain('VU2RESQ>APRS');
    expect(stored?.morseEncoded).toBeTruthy();

    const events = await db.activityEvents
      .where('incidentUuid')
      .equals(incident.uuid)
      .toArray();
    expect(events.some((e) => e.eventType === 'RELAY_RECEIVED')).toBe(true);
  });
});
