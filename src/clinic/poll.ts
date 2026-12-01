// 화면이 보이는 동안만 몇 초마다 다시 가져온다. 실시간 연결(웹소켓) 대신 이것을 쓴다 —
// 설정할 것이 없고, 끊겨도 다음 차례에 저절로 이어진다. 탭이 숨겨지면 멈추고, 다시 보이면 바로 한 번 가져온다.
import { useEffect, useRef } from "react";

export function usePoll(fn: () => Promise<unknown>, ms: number, deps: unknown[]) {
  const latest = useRef(fn);
  latest.current = fn;
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (!alive) return;
      clearTimeout(timer);
      if (document.visibilityState === "visible") {
        try {
          await latest.current();
        } catch {
          /* 다음 차례에 다시 */
        }
      }
      if (alive) timer = setTimeout(tick, ms);
    };
    tick();
    const onVisible = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, deps);
}
