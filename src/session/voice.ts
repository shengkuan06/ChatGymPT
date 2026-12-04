import type { Lang } from '../types';
import { t } from '../i18n';

const RATE = 0.9; // a little slower for elderly listeners
export const VOICE_WAIT_MS = 1000; // Chrome fills getVoices() async; after this, treat the device as having none

let currentAudio: HTMLAudioElement | null = null;
let cancelWait: (() => void) | null = null;

export function pickVoice(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | undefined {
  const matches = voices.filter((v) => new RegExp(`^${lang}([-_]|$)`, 'i').test(v.lang));
  return matches.find((v) => v.default) ?? matches[0];
}

/** Stops any speech, fallback audio or pending voice wait immediately (Stop / I feel pain). */
export function stopSpeech(): void {
  cancelWait?.();
  cancelWait = null;
  globalThis.speechSynthesis?.cancel();
  currentAudio?.pause();
  currentAudio = null;
}

function play(key: string, lang: Lang, audioName: string, voices: SpeechSynthesisVoice[]): void {
  const voice = pickVoice(voices, lang);
  if (voice) {
    const u = new SpeechSynthesisUtterance(t(key, lang));
    u.lang = voice.lang;
    u.voice = voice;
    u.rate = RATE;
    speechSynthesis.speak(u);
    return;
  }
  currentAudio = new Audio(`/audio/${lang}/${audioName}.mp3`);
  currentAudio.play().catch((err) => console.warn(`voice: no audio for ${lang}/${audioName}`, err));
}

/** Speaks i18n `key`. Uses speechSynthesis when a voice for `lang` exists, else /audio/<lang>/<audioName>.mp3. */
export function speakKey(key: string, lang: Lang = 'en', audioName: string = key): void {
  stopSpeech();
  const synth = globalThis.speechSynthesis;
  const voices = synth?.getVoices() ?? [];
  if (!synth || voices.length > 0) return play(key, lang, audioName, voices);

  // Voice list still empty: wait for voiceschanged (or the timeout), then decide.
  const done = () => {
    stopWaiting();
    play(key, lang, audioName, synth.getVoices());
  };
  const timer = setTimeout(done, VOICE_WAIT_MS);
  const stopWaiting = () => {
    clearTimeout(timer);
    synth.removeEventListener('voiceschanged', done);
    cancelWait = null;
  };
  synth.addEventListener('voiceschanged', done);
  cancelWait = stopWaiting;
}

/** Speaks a cue (CONTRACT §6.3 CueId). */
export function speak(cueId: string, lang: Lang = 'en'): void {
  speakKey(`cue.${cueId}`, lang, cueId);
}
