// Web Speech API (de-DE) utilities with Android-safe timing

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function stopSpeaking(): void {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(text: string, enabled: boolean): Promise<void> {
  return new Promise((resolve) => {
    if (!enabled || !('speechSynthesis' in window)) {
      resolve();
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'de-DE';
    utterance.rate = 0.9; // Ruhige, deutliche Aussprache
    utterance.pitch = 1.0;

    let finished = false;
    const done = () => {
      if (!finished) {
        finished = true;
        // 300ms pause so Android mic does not catch tail of TTS audio
        setTimeout(resolve, 300);
      }
    };

    utterance.onend = done;
    utterance.onerror = done;

    // Fallback timeout in case onend never fires on some mobile browsers
    const safetyMs = Math.max(3000, text.length * 95);
    setTimeout(done, safetyMs);

    window.speechSynthesis.speak(utterance);
  });
}

export function listenOnce(options?: {
  timeoutMs?: number;
  onStart?: () => void;
  onEnd?: () => void;
}): {
  promise: Promise<string | null>;
  cancel: () => void;
} {
  const Ctor = getSpeechRecognitionCtor();
  let cancelled = false;
  let recognition: SpeechRecognitionInstance | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const cancel = () => {
    cancelled = true;
    if (timer) clearTimeout(timer);
    try {
      recognition?.abort();
    } catch {
      // ignore
    }
    options?.onEnd?.();
  };

  const promise = new Promise<string | null>((resolve) => {
    if (!Ctor) {
      resolve(null);
      return;
    }

    recognition = new Ctor();
    recognition.lang = 'de-DE';
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;
    recognition.continuous = false;

    let settled = false;
    const finish = (result: string | null) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      options?.onEnd?.();
      resolve(result);
    };

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
      finish(transcript || null);
    };

    recognition.onerror = () => {
      finish(null);
    };

    recognition.onend = () => {
      finish(null);
    };

    const timeoutMs = options?.timeoutMs ?? 8000;
    timer = setTimeout(() => {
      try {
        recognition?.stop();
      } catch {
        // ignore
      }
      finish(null);
    }, timeoutMs);

    try {
      if (!cancelled) {
        options?.onStart?.();
        recognition.start();
      } else {
        finish(null);
      }
    } catch {
      finish(null);
    }
  });

  return { promise, cancel };
}

export function playSoftGong(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(396, ctx.currentTime + 1.4);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 1.55);
  } catch {
    // AudioContext blocked or unavailable
  }
}
