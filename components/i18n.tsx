"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { PIDGIN } from "@/lib/pidgin";

export type Lang = "en" | "pcm";

const KEY = "wetiniowe:lang";
const EVENT = "wetiniowe:lang";

function read(): Lang {
  try {
    return window.localStorage.getItem(KEY) === "pcm" ? "pcm" : "en";
  } catch {
    return "en";
  }
}

/** The language picked right now, for code outside React (e.g. asking the AI in the same language). */
export function currentLang(): Lang {
  return typeof window === "undefined" ? "en" : read();
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export type T = (en: string, vars?: Record<string, string | number>) => string;

/** Fill {name} slots. */
function fill(s: string, vars?: Record<string, string | number>): string {
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

/**
 * English is the source text and the key. In Pidgin, a line with no translation
 * stays in English, so nothing ever shows up blank.
 */
export function useT(): { lang: Lang; setLang: (l: Lang) => void; t: T } {
  const lang = useSyncExternalStore(subscribe, read, () => "en" as Lang);
  const setLang = useCallback((l: Lang) => {
    try {
      window.localStorage.setItem(KEY, l);
    } catch {
      // Storage blocked: the switch still works until the page closes.
    }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  const t = useCallback<T>((en, vars) => fill(lang === "pcm" ? (PIDGIN[en] ?? en) : en, vars), [lang]);
  return { lang, setLang, t };
}

/** Keeps <html lang> in step with the switch, for screen readers. */
export function useHtmlLang() {
  const { lang } = useT();
  useEffect(() => {
    document.documentElement.lang = lang === "pcm" ? "pcm" : "en";
  }, [lang]);
}

export function LangToggle({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const { lang, setLang } = useT();
  return (
    <div role="group" aria-label="Language" className={`inline-flex shrink-0 rounded-full border-2 border-ink/15 bg-receipt p-0.5 text-xs font-semibold ${className}`}>
      {(
        [
          ["en", compact ? "EN" : "English"],
          ["pcm", "Pidgin"],
        ] as const
      ).map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={lang === key}
          aria-label={key === "en" ? "English" : "Nigerian Pidgin"}
          onClick={() => setLang(key)}
          className={`min-h-8 cursor-pointer rounded-full transition-colors ${compact ? "px-2" : "px-2.5"} ${lang === key ? "bg-ink text-receipt" : "text-ink-2 hover:text-ink"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
