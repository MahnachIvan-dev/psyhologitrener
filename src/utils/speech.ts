/**
 * Russian Web Speech API (TTS) helper for auditory memory practice.
 */

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech cancellation quirks
  }
}

export function speakText(
  text: string,
  options?: {
    rate?: number;
    lang?: string;
    onStart?: () => void;
    onEnd?: () => void;
  }
): void {
  if (!isSpeechSupported() || !text.trim()) {
    options?.onEnd?.();
    return;
  }
  stopSpeaking();

  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = options?.lang ?? 'ru-RU';
  utter.rate = options?.rate ?? 0.96;
  utter.pitch = 1.02;

  const voices = window.speechSynthesis.getVoices();
  const ruVoice =
    voices.find((v) => v.lang.toLowerCase().startsWith('ru') && v.localService) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ru'));
  if (ruVoice) {
    utter.voice = ruVoice;
  }

  utter.onstart = () => options?.onStart?.();
  utter.onend = () => options?.onEnd?.();
  utter.onerror = () => options?.onEnd?.();

  try {
    window.speechSynthesis.speak(utter);
  } catch {
    options?.onEnd?.();
  }
}
