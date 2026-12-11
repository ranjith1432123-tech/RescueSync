import type { ResqDatabase } from '../db/resqDb';
import type { SupportedLocale } from '../types/i18n';
import type { VoiceRecordingRecord } from '../types/voice';
import { generateUuid } from '../utils/id';

export const LOCALE_TO_SPEECH_LANG: Record<SupportedLocale, string> = {
  en: 'en-IN',
  kn: 'kn-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  ml: 'ml-IN',
};

export interface VoiceLanguageOption {
  tag: string;
  label: string;
  nativeName: string;
  mappedLocale: SupportedLocale;
  emergencyPhrases: string[];
}

export const VOICE_SPEECH_LANGUAGES: readonly VoiceLanguageOption[] = [
  {
    tag: 'en-IN',
    label: 'English (India)',
    nativeName: 'English (IN)',
    mappedLocale: 'en',
    emergencyPhrases: [
      'Need immediate rescue, people trapped here.',
      'Water level rising fast, medical aid required.',
    ],
  },
  {
    tag: 'en-US',
    label: 'English (International)',
    nativeName: 'English (US)',
    mappedLocale: 'en',
    emergencyPhrases: [
      'SOS emergency, send rescue team to my GPS.',
      'Injured person needs urgent evacuation.',
    ],
  },
  {
    tag: 'kn-IN',
    label: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    mappedLocale: 'kn',
    emergencyPhrases: [
      'ತಕ್ಷಣ ರಕ್ಷಣೆ ಬೇಕು, ಜನರು ಸಿಲುಕಿಕೊಂಡಿದ್ದಾರೆ.',
      'ನೀರು ಮನೆಯೊಳಗೆ ಬಂದಿದೆ, ವೈದ್ಯಕೀಯ ಸಹಾಯ ಬೇಕು.',
    ],
  },
  {
    tag: 'hi-IN',
    label: 'Hindi',
    nativeName: 'हिन्दी',
    mappedLocale: 'hi',
    emergencyPhrases: [
      'तुरंत बचाव सहायता चाहिए, लोग फंसे हुए हैं।',
      'बाढ़ का पानी बढ़ रहा है, एम्बुलेंस भेजें।',
    ],
  },
  {
    tag: 'ta-IN',
    label: 'Tamil',
    nativeName: 'தமிழ்',
    mappedLocale: 'ta',
    emergencyPhrases: [
      'உடனடி மீட்பு உதவி தேவை, மக்கள் சிக்கியுள்ளனர்.',
      'வெள்ள நீர் உயர்கிறது, மருத்துவ உதவி தேவை.',
    ],
  },
  {
    tag: 'te-IN',
    label: 'Telugu',
    nativeName: 'తెలుగు',
    mappedLocale: 'te',
    emergencyPhrases: [
      'తక్షణ సహాయం కావాలి, ప్రజలు చిక్కుకుపోయారు.',
      'వరద నీరు పెరుగుతోంది, వైద్య సహాయం పంపండి.',
    ],
  },
  {
    tag: 'ml-IN',
    label: 'Malayalam',
    nativeName: 'മലയാളം',
    mappedLocale: 'ml',
    emergencyPhrases: [
      'അടിയന്തര രക്ഷാപ്രവർത്തനം ആവശ്യമാണ്, ആളുകൾ കുടുങ്ങിക്കിടക്കുന്നു.',
      'വെള്ളം ഉയരുന്നു, മെഡിക്കൽ സഹായം അയക്കുക.',
    ],
  },
  {
    tag: 'mr-IN',
    label: 'Marathi',
    nativeName: 'मराठी',
    mappedLocale: 'en',
    emergencyPhrases: [
      'त्वरित मदतीची गरज आहे, लोक अडकले आहेत.',
      'पाण्याची पातळी वाढत आहे, वैद्यकीय मदत पाठवा.',
    ],
  },
  {
    tag: 'bn-IN',
    label: 'Bengali',
    nativeName: 'বাংলা',
    mappedLocale: 'en',
    emergencyPhrases: [
      'জরুরি উদ্ধার প্রয়োজন, মানুষ আটকে আছে।',
      'পানি বাড়ছে, দ্রুত চিকিৎসা সহায়তা পাঠান।',
    ],
  },
  {
    tag: 'gu-IN',
    label: 'Gujarati',
    nativeName: 'ગુજરાતી',
    mappedLocale: 'en',
    emergencyPhrases: [
      'તાત્કાલિક બચાવ મદદ જોઈએ છે, લોકો ફસાયા છે.',
    ],
  },
  {
    tag: 'pa-IN',
    label: 'Punjabi',
    nativeName: 'ਪੰਜਾਬੀ',
    mappedLocale: 'en',
    emergencyPhrases: [
      'ਤੁਰੰਤ ਬਚਾਅ ਮਦਦ ਦੀ ਲੋੜ ਹੈ, ਲੋਕ ਫਸੇ ਹੋਏ ਹਨ।',
    ],
  },
  {
    tag: 'ur-IN',
    label: 'Urdu',
    nativeName: 'اردو',
    mappedLocale: 'en',
    emergencyPhrases: [
      'فوری ریسکیو مدد کی ضرورت ہے، لوگ پھنسے ہوئے ہیں۔',
    ],
  },
  {
    tag: 'ar-SA',
    label: 'Arabic',
    nativeName: 'العربية',
    mappedLocale: 'en',
    emergencyPhrases: [
      'نحتاج إلى إنقاذ فوري، هناك أشخاص محاصرون.',
    ],
  },
  {
    tag: 'es-ES',
    label: 'Spanish',
    nativeName: 'Español',
    mappedLocale: 'en',
    emergencyPhrases: [
      'Necesitamos rescate inmediato, hay personas atrapadas.',
    ],
  },
  {
    tag: 'fr-FR',
    label: 'French',
    nativeName: 'Français',
    mappedLocale: 'en',
    emergencyPhrases: [
      'Secours urgent requis, des personnes sont bloquées.',
    ],
  },
  {
    tag: 'ja-JP',
    label: 'Japanese',
    nativeName: '日本語',
    mappedLocale: 'en',
    emergencyPhrases: [
      '至急救助が必要です。閉じ込められている人がいます。',
    ],
  },
] as const;

export function getSpeechLangTag(locale: SupportedLocale): string {
  return LOCALE_TO_SPEECH_LANG[locale];
}

export function getVoiceLanguageOption(tag: string): VoiceLanguageOption {
  return (
    VOICE_SPEECH_LANGUAGES.find((opt) => opt.tag === tag) ??
    VOICE_SPEECH_LANGUAGES[0]
  );
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speakText(text: string, langTag: string): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.trim());
    utterance.lang = langTag;
    utterance.rate = 0.96;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}

export interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionErrorEventLike {
  readonly error: string;
  readonly message?: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

export function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as Window & {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isVoiceRecordingSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

export async function saveVoiceRecordingLocally(
  db: ResqDatabase,
  params: {
    incidentUuid: string | null;
    locale: SupportedLocale;
    transcript: string;
    audioBlob: Blob;
    durationMs: number;
    now?: Date;
  },
): Promise<VoiceRecordingRecord> {
  const now = params.now ?? new Date();
  const record: VoiceRecordingRecord = {
    id: generateUuid(),
    incidentUuid: params.incidentUuid,
    locale: params.locale,
    speechLangTag: getSpeechLangTag(params.locale),
    transcript: params.transcript.trim(),
    mimeType: params.audioBlob.type || 'audio/webm',
    durationMs: Math.max(0, Math.round(params.durationMs)),
    audioBlob: params.audioBlob,
    createdAt: now.toISOString(),
    uploadStatus: 'local_only',
  };

  await db.voiceRecordings.add(record);
  return record;
}

export async function linkVoiceRecordingsToIncident(
  db: ResqDatabase,
  recordingIds: string[],
  incidentUuid: string,
): Promise<void> {
  if (recordingIds.length === 0) return;
  await db.transaction('rw', db.voiceRecordings, async () => {
    for (const id of recordingIds) {
      await db.voiceRecordings.update(id, { incidentUuid });
    }
  });
}
