"use client";

import { Square, Volume2 } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

const noop = () => () => {};
const canSpeak = () => "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

/** A Nigerian English voice when the phone has one, else British, else any English voice. */
function pickVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => /^en[-_]NG$/i.test(v.lang)) ??
    voices.find((v) => /^en[-_]GB$/i.test(v.lang)) ??
    voices.find((v) => /^en\b/i.test(v.lang)) ??
    null
  );
}

/**
 * Reads the result aloud with the phone's own voice (Web Speech API): no audio files to download,
 * nothing sent anywhere. Hidden where the browser cannot speak.
 */
export default function ListenButton({ text, label, stopLabel }: { text: string; label: string; stopLabel: string }) {
  const supported = useSyncExternalStore(noop, canSpeak, () => false);
  const [speaking, setSpeaking] = useState(false);

  // Stop talking when the receipt goes away.
  useEffect(() => () => {
    if (canSpeak()) window.speechSynthesis.cancel();
  }, []);

  if (!supported) return null;

  function toggle() {
    const synth = window.speechSynthesis;
    synth.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? "en-NG";
    u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(u);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={speaking}
      className="no-print mt-3 inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border-2 border-ink bg-white px-4 font-sans text-sm font-semibold text-ink transition-colors hover:bg-paper-2 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-naira"
    >
      {speaking ? <Square className="size-4 fill-current" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
      {speaking ? stopLabel : label}
    </button>
  );
}
