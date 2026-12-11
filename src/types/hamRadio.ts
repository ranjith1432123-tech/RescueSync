import type { SupportedLocale } from './i18n';

export type HamBandId = '2m' | '70cm' | '40m' | '20m' | '80m';

export type HamModulation = 'FM' | 'LSB' | 'USB' | 'CW' | 'APRS';

export type HamPriority = 'MAYDAY' | 'PRIORITY' | 'ROUTINE';

export type HamDirection = 'TX' | 'RX';

export type HamPowerWatts = 5 | 25 | 50;

export interface HamChannelPreset {
  id: string;
  label: string;
  band: HamBandId;
  frequencyMhz: number;
  mode: HamModulation;
  purpose: string;
}

export interface HamMessage {
  id: string;
  direction: HamDirection;
  callsign: string;
  frequencyMhz: number;
  band: HamBandId;
  mode: HamModulation;
  priority: HamPriority;
  message: string;
  aprsPacket: string | null;
  morseEncoded: string | null;
  linkedIncidentUuid: string | null;
  locale: SupportedLocale;
  powerWatts: HamPowerWatts;
  simulated: boolean;
  createdAt: string;
}
