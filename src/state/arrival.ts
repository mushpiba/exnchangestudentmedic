// '한국 첫 건강 준비' 체크리스트에서 학생이 끝냈다고 표시한 항목. 이 기기에만 저장한다.
import { useSyncExternalStore } from "react";

const KEY = "naru-arrival";
const listeners = new Set<() => void>();
let memory: string[] | null = null;

function read(): string[] {
  if (memory) return memory;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    memory = Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    memory = [];
  }
  return memory!;
}

export function toggleArrival(id: string) {
  const now = read();
  memory = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    /* private mode: this tab only */
  }
  listeners.forEach((l) => l());
}

export function useArrivalDone(): string[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read,
    () => [],
  );
}
