// Whether unclear lines may be sent to the AI. On by default; the choice stays on this device.
// Only the redacted narration and the amount of unclear lines are ever sent (see /privacy).

const KEY = "wetiniowe:ai";

export function aiAllowed(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setAiAllowed(on: boolean) {
  try {
    if (on) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, "off");
  } catch {
    // Storage blocked: the choice lasts until the page closes.
  }
}
