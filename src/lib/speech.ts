"use client";

export interface SpeakOptions {
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

let activeSeq = 0;
let currentUtterance: SpeechSynthesisUtterance | null = null;
let voicesWarmed = false;

export function isSpeechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function warmUpVoices(): void {
  if (!isSpeechSupported() || voicesWarmed) return;
  voicesWarmed = true;
  try {
    window.speechSynthesis.getVoices();
  } catch {
    // ignore browser restrictions
  }
}

function pickEnglishVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return undefined;
  return (
    voices.find(
      (v) => v.lang === "en-GB" && !v.name.toLowerCase().includes("compact")
    ) ||
    voices.find((v) => v.lang.startsWith("en-GB")) ||
    voices.find(
      (v) => v.lang === "en-US" && !v.name.toLowerCase().includes("compact")
    ) ||
    voices.find((v) => v.lang.startsWith("en-US")) ||
    voices.find((v) => v.lang.startsWith("en"))
  );
}

export function speakEnglish(
  text: string,
  optionsOrRate: number | SpeakOptions = 0.88
): boolean {
  if (!isSpeechSupported()) return false;
  const cleaned = text.trim();
  if (!cleaned) return false;

  const opts: SpeakOptions =
    typeof optionsOrRate === "number" ? { rate: optionsOrRate } : optionsOrRate;
  const rate = opts.rate ?? 0.88;

  try {
    const seq = ++activeSeq;
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = "en-GB";
    utterance.rate = rate;

    const preferred = pickEnglishVoice();
    if (preferred) {
      utterance.voice = preferred;
    }

    utterance.onstart = () => {
      if (seq !== activeSeq) return;
      opts.onStart?.();
    };

    utterance.onend = () => {
      if (seq !== activeSeq) return;
      currentUtterance = null;
      opts.onEnd?.();
    };

    utterance.onerror = () => {
      if (seq !== activeSeq) return;
      currentUtterance = null;
      opts.onError?.();
    };

    // Keep module reference to prevent Chrome GC from dropping onend callbacks
    currentUtterance = utterance;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    currentUtterance = null;
    opts.onError?.();
    return false;
  }
}

export function stopSpeaking(): void {
  activeSeq++;
  currentUtterance = null;
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
