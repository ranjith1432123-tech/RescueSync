import { Languages, Mic, MicOff, MessageSquarePlus, Square, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ResqDatabase } from '../db/resqDb';
import {
  getSpeechLangTag,
  getSpeechRecognitionConstructor,
  getVoiceLanguageOption,
  isSpeechSynthesisSupported,
  isVoiceRecordingSupported,
  saveVoiceRecordingLocally,
  speakText,
  VOICE_SPEECH_LANGUAGES,
  type SpeechRecognitionInstance,
} from '../services/voiceService';
import type { SupportedLocale } from '../types/i18n';
import type { VoiceRecordingRecord } from '../types/voice';
import { useToast } from './ui/useToast';

interface VoiceTypingControlProps {
  db: ResqDatabase;
  defaultLocale: SupportedLocale;
  onAppendTranscript: (text: string) => void;
  onVoiceRecordingSaved?: (record: VoiceRecordingRecord) => void;
  showQuickPhrases?: boolean;
}

export function VoiceTypingControl({
  db,
  defaultLocale,
  onAppendTranscript,
  onVoiceRecordingSaved,
  showQuickPhrases = true,
}: VoiceTypingControlProps) {
  const { pushToast } = useToast();
  const [speechTagOverride, setSpeechTagOverride] = useState<string | null>(null);
  const activeSpeechTag = speechTagOverride ?? getSpeechLangTag(defaultLocale);
  const activeLangOption = getVoiceLanguageOption(activeSpeechTag);

  const [listening, setListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [lastFinalChunk, setLastFinalChunk] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);

  // Offline Audio Blob Recording (MediaRecorder -> IndexedDB)
  const [recordingAudio, setRecordingAudio] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const recordStartedAtRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const speechSupported = getSpeechRecognitionConstructor() !== null;
  const audioSupported = isVoiceRecordingSupported();
  const ttsSupported = isSpeechSynthesisSupported();

  const toggleVoiceTyping = () => {
    setSpeechError(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      setInterimText('');
      return;
    }

    const Ctor = getSpeechRecognitionConstructor();
    if (!Ctor) {
      setSpeechError(
        'Browser Web Speech API is unavailable here. Use Chrome/Edge for live speech-to-text, use Quick Phrases, or record offline audio below.',
      );
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = activeSpeechTag;
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let interim = '';
        let finalChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = res[0]?.transcript ?? '';
          if (res.isFinal) {
            finalChunk += `${text} `;
          } else {
            interim += text;
          }
        }
        setInterimText(interim.trim());
        if (finalChunk.trim()) {
          const trimmed = finalChunk.trim();
          setLastFinalChunk(trimmed);
          onAppendTranscript(trimmed);
        }
      };

      recognition.onerror = (event) => {
        const msg =
          event.error === 'not-allowed'
            ? 'Microphone permission denied.'
            : `Voice typing error (${event.error}). Note: Web Speech API may require internet; offline audio recording and quick phrases still work.`;
        setSpeechError(msg);
        setListening(false);
        setInterimText('');
      };

      recognition.onend = () => {
        setListening(false);
        setInterimText('');
      };

      recognitionRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch (err) {
      setSpeechError(err instanceof Error ? err.message : String(err));
      setListening(false);
    }
  };

  const startAudioRecording = async () => {
    setAudioError(null);
    if (!audioSupported) {
      setAudioError('MediaRecorder audio capture is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recordStartedAtRef.current = Date.now();
      setRecordingSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;

        const durationMs = Date.now() - recordStartedAtRef.current;
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });

        void saveVoiceRecordingLocally(db, {
          incidentUuid: null,
          locale: activeLangOption.mappedLocale,
          transcript: interimText || lastFinalChunk,
          audioBlob: blob,
          durationMs,
        }).then((saved) => {
          onVoiceRecordingSaved?.(saved);
          pushToast({
            title: 'Offline voice note saved',
            description: `${(durationMs / 1000).toFixed(1)}s (${activeSpeechTag}) stored in IndexedDB`,
            variant: 'success',
          });
        });
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingAudio(true);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);
    } catch (err) {
      setAudioError(err instanceof Error ? err.message : 'Unable to access microphone.');
    }
  };

  const stopAudioRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecordingAudio(false);
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
            <Languages className="h-3.5 w-3.5 text-cyan-400" />
            <span>Voice Language ({VOICE_SPEECH_LANGUAGES.length}):</span>
            <select
              aria-label="Voice typing language"
              value={activeSpeechTag}
              onChange={(e) => {
                setSpeechTagOverride(e.target.value);
                if (listening) {
                  recognitionRef.current?.stop();
                  setListening(false);
                }
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-cyan-200 focus:border-cyan-400 focus:outline-none"
            >
              {VOICE_SPEECH_LANGUAGES.map((opt) => (
                <option key={opt.tag} value={opt.tag} className="bg-slate-900">
                  {opt.nativeName} · {opt.label} ({opt.tag})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleVoiceTyping}
            aria-pressed={listening}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none ${
              listening
                ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                : 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
            }`}
          >
            {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            {listening ? 'Stop Voice Typing' : 'Multilingual Voice Typing'}
          </button>

          {!recordingAudio ? (
            <button
              type="button"
              onClick={() => {
                void startAudioRecording();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Record Offline Audio
            </button>
          ) : (
            <button
              type="button"
              onClick={stopAudioRecording}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400 bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop Audio ({recordingSeconds}s)
            </button>
          )}
        </div>
      </div>

      {listening && (
        <div className="mt-2 flex items-center gap-2 rounded-lg border border-cyan-500/30 bg-cyan-950/30 px-2.5 py-1.5 text-xs text-cyan-200">
          <span className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
          <span>
            Listening in <strong>{activeLangOption.nativeName} ({activeSpeechTag})</strong>
            {interimText ? `: "${interimText}"` : ' — speak clearly...'}
          </span>
        </div>
      )}

      {showQuickPhrases && activeLangOption.emergencyPhrases.length > 0 && (
        <div className="mt-2.5 border-t border-slate-800/80 pt-2">
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1 font-semibold">
              <MessageSquarePlus className="h-3 w-3 text-cyan-400" />
              Quick Emergency Phrases ({activeLangOption.nativeName})
            </span>
            {ttsSupported && (lastFinalChunk || activeLangOption.emergencyPhrases[0]) && (
              <button
                type="button"
                onClick={() => {
                  const sample = lastFinalChunk || activeLangOption.emergencyPhrases[0];
                  speakText(sample, activeSpeechTag);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:text-cyan-200"
              >
                <Volume2 className="h-3 w-3" />
                Speak Phrase
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeLangOption.emergencyPhrases.map((phrase, idx) => (
              <button
                key={`${activeSpeechTag}-${idx}`}
                type="button"
                onClick={() => {
                  setLastFinalChunk(phrase);
                  onAppendTranscript(phrase);
                }}
                className="rounded-lg border border-slate-700 bg-slate-900/90 px-2.5 py-1 text-left text-[11px] text-slate-200 transition hover:border-cyan-500/50 hover:bg-slate-800"
              >
                + {phrase}
              </button>
            ))}
          </div>
        </div>
      )}

      {!speechSupported && !speechError && (
        <p className="mt-1.5 text-[11px] text-slate-400">
          Live speech-to-text requires browser SpeechRecognition (Chrome/Edge); quick emergency
          phrases &amp; offline audio recording work locally via IndexedDB.
        </p>
      )}

      {speechError && (
        <p role="alert" className="mt-2 text-xs text-amber-300">
          {speechError}
        </p>
      )}

      {audioError && (
        <p role="alert" className="mt-2 text-xs text-rose-300">
          {audioError}
        </p>
      )}
    </div>
  );
}
