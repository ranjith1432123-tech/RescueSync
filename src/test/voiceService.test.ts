import { afterEach, describe, expect, it } from 'vitest';
import { ResqDatabase } from '../db/resqDb';
import {
  getSpeechLangTag,
  getVoiceLanguageOption,
  linkVoiceRecordingsToIncident,
  saveVoiceRecordingLocally,
  VOICE_SPEECH_LANGUAGES,
} from '../services/voiceService';
import { SUPPORTED_LOCALES } from '../types/i18n';

const openDbs: ResqDatabase[] = [];

function makeTestDb(): ResqDatabase {
  const db = new ResqDatabase(`test_voice_${Math.random().toString(36).slice(2)}`);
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

describe('Multilingual Voice Typing & Offline Audio Storage', () => {
  it('maps all 6 supported RescueSync languages to valid BCP-47 speech tags and provides expanded multilingual voice options', () => {
    const tags = SUPPORTED_LOCALES.map((l) => getSpeechLangTag(l.code));
    expect(tags).toEqual(['en-IN', 'kn-IN', 'hi-IN', 'ta-IN', 'te-IN', 'ml-IN']);
    expect(VOICE_SPEECH_LANGUAGES.length).toBeGreaterThanOrEqual(16);
    expect(getVoiceLanguageOption('mr-IN').label).toBe('Marathi');
    expect(getVoiceLanguageOption('kn-IN').emergencyPhrases.length).toBeGreaterThan(0);
  });

  it('saves offline audio blobs in IndexedDB and links them to an incident UUID', async () => {
    const db = makeTestDb();
    const audioBlob = new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/webm' });

    const saved = await saveVoiceRecordingLocally(db, {
      incidentUuid: null,
      locale: 'kn',
      transcript: 'ನೀರು ಮನೆಯೊಳಗೆ ಬಂದಿದೆ',
      audioBlob,
      durationMs: 3200,
    });

    expect(saved.speechLangTag).toBe('kn-IN');
    expect(saved.uploadStatus).toBe('local_only');
    expect(saved.incidentUuid).toBeNull();

    await linkVoiceRecordingsToIncident(db, [saved.id], 'inc-voice-1');
    const updated = await db.voiceRecordings.get(saved.id);
    expect(updated?.incidentUuid).toBe('inc-voice-1');
    expect(updated?.transcript).toBe('ನೀರು ಮನೆಯೊಳಗೆ ಬಂದಿದೆ');
  });
});
