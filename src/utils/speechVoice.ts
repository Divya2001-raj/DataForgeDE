export interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: ((ev: Event) => void) | null;
  onresult: ((ev: SpeechRecognitionResultEventLike) => void) | null;
  onspeechstart: ((ev: Event) => void) | null;
  onerror: ((ev: { error?: string; message?: string }) => void) | null;
  onend: ((ev: Event) => void) | null;
}

export interface SpeechRecognitionResultEventLike extends Event {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    length: number;
    [index: number]: {
      transcript: string;
      confidence: number;
    };
  }>;
}

export interface VoicePrefs {
  voiceUri: string; // 'auto' or SpeechSynthesisVoice.voiceURI
  rate: number;     // 0.95 to 1.15 (default 1.04)
  pitch: number;    // 0.95 to 1.06 (default 1.0)
}

const VOICE_PREFS_STORAGE_KEY = 'dataforge_mock_voice_prefs';

export const DEFAULT_VOICE_PREFS: VoicePrefs = {
  voiceUri: 'auto',
  rate: 1.04,
  pitch: 1.0,
};

export function loadVoicePrefs(): VoicePrefs {
  try {
    const raw = localStorage.getItem(VOICE_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_VOICE_PREFS;
    const parsed = JSON.parse(raw) as Partial<VoicePrefs>;
    const rate =
      typeof parsed.rate === 'number' && !Number.isNaN(parsed.rate)
        ? Math.min(1.15, Math.max(0.95, Number(parsed.rate.toFixed(2))))
        : DEFAULT_VOICE_PREFS.rate;
    const pitch =
      typeof parsed.pitch === 'number' && !Number.isNaN(parsed.pitch)
        ? Math.min(1.06, Math.max(0.95, Number(parsed.pitch.toFixed(2))))
        : DEFAULT_VOICE_PREFS.pitch;
    const voiceUri =
      typeof parsed.voiceUri === 'string' && parsed.voiceUri.trim()
        ? parsed.voiceUri.trim()
        : 'auto';
    return { voiceUri, rate, pitch };
  } catch {
    return DEFAULT_VOICE_PREFS;
  }
}

export function saveVoicePrefs(prefs: VoicePrefs): void {
  try {
    localStorage.setItem(VOICE_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

const ROBOTIC_ENGINE_RX = /\bespeak\b|espeak-ng|mbrola|festival|flite|pico/i;

const PREFERRED_FEMALE_VOICE_PATTERNS: RegExp[] = [
  /microsoft aria/i,
  /microsoft jenny/i,
  /microsoft neerja/i,
  /microsoft ava/i,
  /microsoft emma/i,
  /microsoft sonia/i,
  /microsoft libby/i,
  /google uk english female/i,
  /google us english/i,
  /samantha/i,
  /karen/i,
  /victoria/i,
  /veena/i,
  /serena/i,
  /moira/i,
  /tessa/i,
  /microsoft zira/i,
  /female/i,
];

const PREFERRED_MALE_VOICE_PATTERNS: RegExp[] = [
  /microsoft guy/i,
  /microsoft andrew/i,
  /microsoft ryan/i,
  /microsoft prabhat/i,
  /google uk english male/i,
  /daniel/i,
  /alex/i,
  /rishi/i,
  /microsoft david/i,
  /male/i,
];

export function scoreVoiceQuality(
  voice: SpeechSynthesisVoice,
  gender: 'female' | 'male' = 'female'
): number {
  const name = voice.name || '';
  const lang = (voice.lang || '').toLowerCase();

  if (ROBOTIC_ENGINE_RX.test(name) || ROBOTIC_ENGINE_RX.test(voice.voiceURI || '')) {
    return -1000;
  }

  let score = 0;
  if (lang.startsWith('en-us') || lang.startsWith('en-gb') || lang.startsWith('en-in') || lang.startsWith('en-au')) {
    score += 40;
  } else if (lang.startsWith('en')) {
    score += 25;
  } else {
    score -= 50;
  }

  if (/natural|neural|online/i.test(name)) score += 90;
  if (/enhanced|premium/i.test(name)) score += 75;
  if (/google/i.test(name)) score += 65;
  if (/microsoft/i.test(name)) score += 60;

  const patterns =
    gender === 'male' ? PREFERRED_MALE_VOICE_PATTERNS : PREFERRED_FEMALE_VOICE_PATTERNS;
  for (let i = 0; i < patterns.length; i++) {
    if (patterns[i].test(name)) {
      score += Math.max(20, 80 - i * 3);
      break;
    }
  }

  if (voice.localService === false) {
    score += 10;
  }

  return score;
}

export function getSortedBrowserVoices(
  gender: 'female' | 'male' = 'female'
): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return [];

  const nonRobotic = voices.filter(
    (v) => !ROBOTIC_ENGINE_RX.test(v.name || '') && !ROBOTIC_ENGINE_RX.test(v.voiceURI || '')
  );
  const pool = nonRobotic.length > 0 ? nonRobotic : voices;

  return [...pool].sort((a, b) => {
    const diff = scoreVoiceQuality(b, gender) - scoreVoiceQuality(a, gender);
    if (diff !== 0) return diff;
    return a.name.localeCompare(b.name);
  });
}

export function pickNaturalEnglishVoice(
  gender: 'female' | 'male' = 'female',
  preferredVoiceUri?: string
): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const rawVoices = window.speechSynthesis.getVoices();
  if (!rawVoices.length) return null;

  if (preferredVoiceUri && preferredVoiceUri !== 'auto') {
    const chosen = rawVoices.find((v) => v.voiceURI === preferredVoiceUri || v.name === preferredVoiceUri);
    if (chosen) return chosen;
  }

  const sorted = getSortedBrowserVoices(gender);
  return sorted[0] || rawVoices.find((v) => v.default) || rawVoices[0] || null;
}

export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*#_~>]/g, '')
    .replace(/^\s*[-•\d.)]+\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isLikelyTtsEcho(candidateSpeech: string, activeSpokenText: string): boolean {
  const cleanCandidate = candidateSpeech.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
  const cleanSpoken = activeSpokenText.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim();
  if (!cleanCandidate || !cleanSpoken) return false;

  const candWords = cleanCandidate.split(/\s+/).filter((w) => w.length >= 3);
  if (candWords.length === 0) return true;
  if (cleanSpoken.includes(cleanCandidate)) return true;

  const spokenWordSet = new Set(cleanSpoken.split(/\s+/));
  const overlapCount = candWords.filter((w) => spokenWordSet.has(w)).length;
  return overlapCount / candWords.length >= 0.65;
}
