import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { pickVoice, speak, speakKey, stopSpeech, VOICE_WAIT_MS } from './voice';

const v = (lang: string, isDefault = false) => ({ lang, default: isDefault, name: lang }) as SpeechSynthesisVoice;

describe('pickVoice', () => {
  test('matches language prefix with - or _', () => {
    expect(pickVoice([v('fr-FR'), v('en-GB')], 'en')?.lang).toBe('en-GB');
    expect(pickVoice([v('ms_MY')], 'ms')?.lang).toBe('ms_MY');
  });
  test('prefers the default voice for that language', () => {
    expect(pickVoice([v('en-US'), v('en-GB', true)], 'en')?.lang).toBe('en-GB');
  });
  test('does not match a different language sharing letters', () => {
    expect(pickVoice([v('ta-IN')], 'en')).toBeUndefined();
    expect(pickVoice([v('enx-XX')], 'en')).toBeUndefined();
  });
  test('prefers the Malaysian region, then the listed fallbacks, over the device default', () => {
    expect(pickVoice([v('ta-IN', true), v('ta-MY')], 'ta')?.lang).toBe('ta-MY');
    expect(pickVoice([v('ta-LK', true), v('ta-IN')], 'ta')?.lang).toBe('ta-IN');
    expect(pickVoice([v('ms-SG', true), v('ms_MY')], 'ms')?.lang).toBe('ms_MY');
    expect(pickVoice([v('zh-TW', true), v('cmn-Hans-CN')], 'zh')?.lang).toBe('cmn-Hans-CN');
  });
  test('never reads Mandarin text with a Cantonese voice; no voice means the MP3 plays', () => {
    expect(pickVoice([v('zh-HK', true), v('yue-Hant-HK')], 'zh')).toBeUndefined();
    expect(pickVoice([v('zh-HK', true), v('zh-TW')], 'zh')?.lang).toBe('zh-TW');
  });
});

describe('speak routing', () => {
  let voices: SpeechSynthesisVoice[];
  let listeners: (() => void)[] = [];
  const synth = {
    getVoices: () => voices, speak: vi.fn(), cancel: vi.fn(),
    addEventListener: (_: string, fn: () => void) => void listeners.push(fn),
    removeEventListener: (_: string, fn: () => void) => { listeners = listeners.filter((l) => l !== fn); },
  };
  const audio = { play: vi.fn(() => Promise.resolve()), pause: vi.fn(), src: '' };
  const Audio = vi.fn(function (this: unknown, src: string) { audio.src = src; return audio; });

  afterEach(() => vi.useRealTimers());
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    listeners = [];
    Object.assign(globalThis, {
      speechSynthesis: synth,
      SpeechSynthesisUtterance: function (this: Record<string, unknown>, text: string) { this.text = text; },
      Audio,
    });
  });

  test('uses speechSynthesis when a voice exists', () => {
    voices = [v('en-US')];
    speak('sit_up', 'en');
    expect(synth.speak).toHaveBeenCalledWith(expect.objectContaining({ text: 'Sit up straight, please.' }));
    expect(Audio).not.toHaveBeenCalled();
  });

  test('plays /audio/<lang>/<cueId>.mp3 when voices are loaded but none match', () => {
    voices = [v('en-US')];
    speak('sit_up', 'ms');
    expect(synth.speak).not.toHaveBeenCalled();
    expect(audio.src).toBe('/audio/ms/sit_up.mp3');
    expect(audio.play).toHaveBeenCalled();
  });

  test('empty voice list: waits for voiceschanged, then speaks', () => {
    voices = [];
    speakKey('ob.name.q', 'en');
    expect(synth.speak).not.toHaveBeenCalled();
    voices = [v('en-US')];
    listeners.forEach((fn) => fn());
    expect(synth.speak).toHaveBeenCalledWith(expect.objectContaining({ text: 'What should we call you?' }));
  });

  test('empty voice list that never loads: plays the mp3 after the timeout', () => {
    voices = [];
    speak('praise_1', 'en');
    vi.advanceTimersByTime(VOICE_WAIT_MS);
    expect(synth.speak).not.toHaveBeenCalled();
    expect(audio.src).toBe('/audio/en/praise_1.mp3');
    expect(audio.play).toHaveBeenCalled();
  });

  test('stopSpeech while waiting for voices: nothing plays', () => {
    voices = [];
    speak('praise_1', 'en');
    stopSpeech();
    vi.advanceTimersByTime(VOICE_WAIT_MS);
    expect(synth.speak).not.toHaveBeenCalled();
    expect(Audio).not.toHaveBeenCalled();
  });

  test('stopSpeech cancels speech and pauses audio', () => {
    voices = [v('en-US')];
    speak('sit_up', 'ms');
    stopSpeech();
    expect(synth.cancel).toHaveBeenCalled();
    expect(audio.pause).toHaveBeenCalled();
  });
});
