export interface SpeechAlternativeLike {
  readonly transcript: string;
}

export interface SpeechResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: SpeechAlternativeLike | undefined;
}

export interface SpeechResultListLike {
  readonly length: number;
  readonly [index: number]: SpeechResultLike | undefined;
}

export interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: SpeechResultListLike;
}

export interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

export interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  }
}

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function mergeVoiceTranscript(prefix: string, transcript: string): string {
  const cleanTranscript = transcript.trim();
  const cleanPrefix = prefix.trim();
  if (!cleanTranscript) {
    return prefix;
  }
  if (!cleanPrefix) {
    return cleanTranscript;
  }
  return `${cleanPrefix} ${cleanTranscript}`;
}

export function extractTranscriptFromEvent(event: SpeechRecognitionEventLike): {
  transcript: string;
  isFinal: boolean;
} {
  const parts: string[] = [];
  let hasFinal = false;
  for (let i = 0; i < event.results.length; i += 1) {
    const result = event.results[i];
    if (!result) continue;
    const alt = result[0];
    if (alt?.transcript) {
      parts.push(alt.transcript);
    }
    if (result.isFinal) {
      hasFinal = true;
    }
  }
  return {
    transcript: parts.join(' ').trim(),
    isFinal: hasFinal,
  };
}
