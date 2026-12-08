import { useSyncExternalStore } from "react";

// An explicit review preference, separate from confirmed facility data and clinic accounts.
const KEY = "naru-place-examples";
const EVENT = "naru-place-examples-change";
function read() {
  try { const value = localStorage.getItem(KEY); return value === null ? import.meta.env.DEV : value === "1"; }
  catch { return false; }
}
function subscribe(change: () => void) {
  window.addEventListener(EVENT, change);
  window.addEventListener("storage", change);
  return () => { window.removeEventListener(EVENT, change); window.removeEventListener("storage", change); };
}
export function usePlaceExamples() {
  const enabled = useSyncExternalStore(subscribe, read, () => false);
  return [enabled, (value: boolean) => {
    try { localStorage.setItem(KEY, value ? "1" : "0"); window.dispatchEvent(new Event(EVENT)); } catch { /* unavailable storage */ }
  }] as const;
}
