"use client";

import { useSyncExternalStore } from "react";
import { localISO } from "@/lib/dates";

const noop = () => () => {};

/** Today in the browser's time zone (yyyy-mm-dd), or null while rendering on the server. */
export function useToday(): string | null {
  return useSyncExternalStore(noop, () => localISO(new Date()), () => null);
}
