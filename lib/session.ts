// Keep your sorting through a refresh (this tab only) and, if you ask, on this device.
// Nothing is sent anywhere: sessionStorage and localStorage stay in the browser.

import type { ClassifiedTxn, Details, StatementPeriod, Txn } from "./types";

export interface SavedAccount {
  label: string;
  txns: Txn[];
  outflows: Txn[];
}

export const SESSION_KEY = "wetiniowe:session:v1";
const VERSION = 1;

/** A statement source without the sample persona's own lines (they are rebuilt from its id). */
export type SavedSource = { kind: "sample"; personaId: string } | { kind: "file"; name: string; sample?: boolean } | { kind: "paste" };

export interface SavedSession {
  v: typeof VERSION;
  savedAt: string;
  /** One source per account, in the same order as `accounts`. */
  sources: SavedSource[];
  accounts: SavedAccount[];
  txns: ClassifiedTxn[];
  period: StatementPeriod | null;
  warnings: string[];
  details: Details;
  foundOff: string[];
  /** true when the user asked to keep it on this device (localStorage), else this tab only. */
  remember: boolean;
  /** Where to pick up: the sort screen, or the receipt once it was printed. */
  step: "sort" | "receipt";
}

function stores(): { tab: Storage | null; device: Storage | null } {
  if (typeof window === "undefined") return { tab: null, device: null };
  try {
    return { tab: window.sessionStorage, device: window.localStorage };
  } catch {
    return { tab: null, device: null };
  }
}

function valid(x: unknown): x is SavedSession {
  const s = x as SavedSession;
  return (
    !!s &&
    s.v === VERSION &&
    Array.isArray(s.txns) &&
    s.txns.length > 0 &&
    Array.isArray(s.sources) &&
    Array.isArray(s.accounts) &&
    s.sources.length === s.accounts.length &&
    !!s.details &&
    (s.step === "sort" || s.step === "receipt")
  );
}

export const SESSION_EVENT = "wetiniowe:session";

let cache: { raw: string | null; value: SavedSession | null } = { raw: null, value: null };

/** Same object until the stored session changes, as useSyncExternalStore needs. */
export function savedSessionSnapshot(): SavedSession | null {
  const { tab, device } = stores();
  let raw: string | null = null;
  try {
    raw = tab?.getItem(SESSION_KEY) ?? device?.getItem(SESSION_KEY) ?? null;
  } catch {
    raw = null;
  }
  if (raw !== cache.raw) cache = { raw, value: raw ? loadSession() : null };
  return cache.value;
}

export function subscribeSession(cb: () => void) {
  window.addEventListener(SESSION_EVENT, cb);
  return () => window.removeEventListener(SESSION_EVENT, cb);
}

const changed = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SESSION_EVENT));
};

export function loadSession(): SavedSession | null {
  const { tab, device } = stores();
  for (const store of [tab, device]) {
    try {
      const raw = store?.getItem(SESSION_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as unknown;
      if (valid(parsed)) return parsed;
    } catch {
      // Broken or blocked storage: start fresh.
    }
  }
  return null;
}

/** Save the session. Returns false when the browser refused (storage full or blocked): the app still works, it just won't remember. */
export function saveSession(s: Omit<SavedSession, "v" | "savedAt">): boolean {
  const { tab, device } = stores();
  const data: SavedSession = { ...s, v: VERSION, savedAt: new Date().toISOString() };
  let ok = true;
  try {
    const raw = JSON.stringify(data);
    tab?.setItem(SESSION_KEY, raw);
    if (s.remember) device?.setItem(SESSION_KEY, raw);
    else device?.removeItem(SESSION_KEY);
  } catch {
    ok = false;
    // Don't leave an older, smaller session behind that would restore the wrong statement.
    try {
      tab?.removeItem(SESSION_KEY);
      device?.removeItem(SESSION_KEY);
    } catch {
      // Nothing more to do.
    }
  }
  changed();
  return ok;
}

export function clearSession() {
  const { tab, device } = stores();
  try {
    tab?.removeItem(SESSION_KEY);
    device?.removeItem(SESSION_KEY);
  } catch {
    // Nothing to clear.
  }
  changed();
}
