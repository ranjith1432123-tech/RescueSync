import { appendActivityEvent, type ResqDatabase } from '../db/resqDb';
import type {
  HamBandId,
  HamChannelPreset,
  HamDirection,
  HamMessage,
  HamModulation,
  HamPowerWatts,
  HamPriority,
} from '../types/hamRadio';
import type { SupportedLocale } from '../types/i18n';
import type { IncidentReport } from '../types/incident';
import { generateUuid } from '../utils/id';

export const HAM_EMERGENCY_PRESETS: readonly HamChannelPreset[] = [
  {
    id: '2m-calling',
    label: '2m VHF National Calling',
    band: '2m',
    frequencyMhz: 145.5,
    mode: 'FM',
    purpose: 'Local Line-of-Sight Simplex Distress & Rescue Team Coordination',
  },
  {
    id: '2m-aprs',
    label: '2m APRS / Packet Beacon',
    band: '2m',
    frequencyMhz: 144.8,
    mode: 'APRS',
    purpose: 'Automated GPS Position & Short SOS Telemetry Packets',
  },
  {
    id: '70cm-uhf',
    label: '70cm UHF Tactical',
    band: '70cm',
    frequencyMhz: 433.5,
    mode: 'FM',
    purpose: 'Urban Building Penetration & Control Room Local Relay',
  },
  {
    id: '40m-nvis',
    label: '40m HF Regional NVIS',
    band: '40m',
    frequencyMhz: 7.05,
    mode: 'LSB',
    purpose: 'Day/Night Regional Disaster Net (0–500 km skywave)',
  },
  {
    id: '20m-intercon',
    label: '20m HF Intercon Net',
    band: '20m',
    frequencyMhz: 14.3,
    mode: 'USB',
    purpose: 'Long-Range National & Maritime Emergency Traffic',
  },
  {
    id: '80m-night',
    label: '80m HF Night NVIS',
    band: '80m',
    frequencyMhz: 3.985,
    mode: 'CW',
    purpose: 'Low-Bandwidth Nighttime CW Morse & Emergency Check-In',
  },
] as const;

const MORSE_TABLE: Record<string, string> = {
  A: '.-',
  B: '-...',
  C: '-.-.',
  D: '-..',
  E: '.',
  F: '..-.',
  G: '--.',
  H: '....',
  I: '..',
  J: '.---',
  K: '-.-',
  L: '.-..',
  M: '--',
  N: '-.',
  O: '---',
  P: '.--.',
  Q: '--.-',
  R: '.-.',
  S: '...',
  T: '-',
  U: '..-',
  V: '...-',
  W: '.--',
  X: '-..-',
  Y: '-.--',
  Z: '--..',
  '0': '-----',
  '1': '.----',
  '2': '..---',
  '3': '...--',
  '4': '....-',
  '5': '.....',
  '6': '-....',
  '7': '--...',
  '8': '---..',
  '9': '----.',
  '/': '-..-.',
  '.': '.-.-.-',
  '-': '-....-',
};

export function encodeMorse(input: string): string {
  const words = input.trim().toUpperCase().split(/\s+/);
  return words
    .filter(Boolean)
    .map((word) =>
      Array.from(word)
        .map((ch) => MORSE_TABLE[ch] ?? '')
        .filter(Boolean)
        .join(' '),
    )
    .filter(Boolean)
    .join(' / ');
}

function formatAprsCoord(value: number, isLat: boolean): string {
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const min = (abs - deg) * 60;
  const degPad = isLat ? String(deg).padStart(2, '0') : String(deg).padStart(3, '0');
  const minStr = min.toFixed(2).padStart(5, '0');
  const hemi = isLat ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  return `${degPad}${minStr}${hemi}`;
}

export function formatAprsPacket(params: {
  callsign: string;
  lat: number | null;
  lng: number | null;
  comment: string;
}): string {
  const cleanCall = (params.callsign.trim().toUpperCase() || 'VU2RESQ').slice(0, 9);
  const cleanComment = params.comment.replace(/[\r\n]+/g, ' ').trim().slice(0, 67);
  if (params.lat !== null && params.lng !== null) {
    const latStr = formatAprsCoord(params.lat, true);
    const lngStr = formatAprsCoord(params.lng, false);
    return `${cleanCall}>APRS,WIDE1-1,WIDE2-1:!${latStr}/${lngStr}#${cleanComment}`;
  }
  return `${cleanCall}>APRS,WIDE1-1:>${cleanComment}`;
}

export async function playMorseAudio(
  morseCode: string,
  options?: { frequencyHz?: number; wpm?: number; signal?: AbortSignal },
): Promise<void> {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  const freq = options?.frequencyHz ?? 700;
  const wpm = Math.max(8, Math.min(30, options?.wpm ?? 16));
  const dotSec = 1.2 / wpm;

  const ctx = new AudioCtx();
  const gain = ctx.createGain();
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, ctx.currentTime);
  osc.connect(gain);
  gain.connect(ctx.destination);

  let t = ctx.currentTime + 0.04;
  for (const ch of morseCode) {
    if (ch === '.') {
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.008);
      gain.gain.setValueAtTime(0.22, t + dotSec - 0.008);
      gain.gain.linearRampToValueAtTime(0.0001, t + dotSec);
      t += dotSec * 2;
    } else if (ch === '-') {
      const dashSec = dotSec * 3;
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.22, t + 0.008);
      gain.gain.setValueAtTime(0.22, t + dashSec - 0.008);
      gain.gain.linearRampToValueAtTime(0.0001, t + dashSec);
      t += dashSec + dotSec;
    } else if (ch === ' ') {
      t += dotSec * 2;
    } else if (ch === '/') {
      t += dotSec * 4;
    }
  }

  osc.start();
  osc.stop(t + 0.05);

  await new Promise<void>((resolve) => {
    const onAbort = () => {
      try {
        osc.stop();
        void ctx.close();
      } catch {
        // ignore close errors
      }
      resolve();
    };
    if (options?.signal) {
      if (options.signal.aborted) {
        onAbort();
        return;
      }
      options.signal.addEventListener('abort', onAbort, { once: true });
    }
    osc.onended = () => {
      options?.signal?.removeEventListener('abort', onAbort);
      void ctx.close().catch(() => {});
      resolve();
    };
  });
}

export async function logHamMessage(
  db: ResqDatabase,
  params: {
    direction: HamDirection;
    callsign: string;
    frequencyMhz: number;
    band: HamBandId;
    mode: HamModulation;
    priority: HamPriority;
    message: string;
    locale: SupportedLocale;
    powerWatts: HamPowerWatts;
    linkedIncident?: IncidentReport | null;
    simulated?: boolean;
    now?: Date;
  },
): Promise<HamMessage> {
  const now = params.now ?? new Date();
  const cleanMessage = params.message.trim();
  if (!cleanMessage) {
    throw new Error('HAM radio message text cannot be empty.');
  }

  const aprsPacket =
    params.mode === 'APRS' || params.linkedIncident
      ? formatAprsPacket({
          callsign: params.callsign,
          lat: params.linkedIncident?.coordinates?.lat ?? null,
          lng: params.linkedIncident?.coordinates?.lng ?? null,
          comment: cleanMessage,
        })
      : null;

  const morseEncoded =
    params.mode === 'CW' || params.priority === 'MAYDAY'
      ? encodeMorse(cleanMessage.slice(0, 64))
      : null;

  const record: HamMessage = {
    id: generateUuid(),
    direction: params.direction,
    callsign: params.callsign.trim().toUpperCase() || 'VU2RESQ',
    frequencyMhz: Number(params.frequencyMhz.toFixed(3)),
    band: params.band,
    mode: params.mode,
    priority: params.priority,
    message: cleanMessage,
    aprsPacket,
    morseEncoded,
    linkedIncidentUuid: params.linkedIncident?.uuid ?? null,
    locale: params.locale,
    powerWatts: params.powerWatts,
    simulated: params.simulated ?? true,
    createdAt: now.toISOString(),
  };

  await db.hamMessages.add(record);

  if (params.linkedIncident) {
    await appendActivityEvent(db, {
      id: generateUuid(),
      incidentUuid: params.linkedIncident.uuid,
      eventType: 'RELAY_RECEIVED',
      actorId: record.callsign,
      actorRole: 'relay',
      timestamp: now.toISOString(),
      summary: `HAM Radio ${record.direction} (${record.frequencyMhz} MHz ${record.mode}): ${cleanMessage.slice(0, 80)}`,
      metadata: {
        channel: 'ham_radio',
        frequencyMhz: record.frequencyMhz,
        mode: record.mode,
        simulated: record.simulated,
      },
    });
  }

  return record;
}

const SIMULATED_RX_SAMPLES: ReadonlyArray<{
  callsign: string;
  priority: HamPriority;
  message: string;
}> = [
  {
    callsign: 'VU2KARN',
    priority: 'PRIORITY',
    message: 'Net Control copy: Ward 4 school shelter open, 42 beds & clean water available.',
  },
  {
    callsign: 'VU3BLR',
    priority: 'MAYDAY',
    message: 'Medical team needed near Old Bridge approach, 2 injured, road flooded.',
  },
  {
    callsign: 'VU2NDRF',
    priority: 'ROUTINE',
    message: 'Repeater link green on 145.500 MHz. Rescue Boat Alpha standing by.',
  },
];

export async function simulateIncomingHamRx(
  db: ResqDatabase,
  params: {
    frequencyMhz: number;
    band: HamBandId;
    mode: HamModulation;
  },
): Promise<HamMessage> {
  const sample =
    SIMULATED_RX_SAMPLES[Math.floor(Math.random() * SIMULATED_RX_SAMPLES.length)];
  return logHamMessage(db, {
    direction: 'RX',
    callsign: sample.callsign,
    frequencyMhz: params.frequencyMhz,
    band: params.band,
    mode: params.mode,
    priority: sample.priority,
    message: sample.message,
    locale: 'en',
    powerWatts: 25,
    simulated: true,
  });
}
