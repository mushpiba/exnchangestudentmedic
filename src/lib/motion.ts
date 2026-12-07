// 화면이 바뀔 때의 움직임(2026-12-07). 기준은 codex/uiux-research-2026-12-06/03_인터랙션_명세.md:
// 다음 화면은 오른쪽 24px에서 240ms 동안 자리 잡으며 나타나고, 뒤로 가면 반대쪽에서 온다.
// 문진 질문 사이는 16px만 움직인다. 휴대폰에서 '동작 줄이기'를 켜면 움직이지 않는다.

export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

export const reducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Direction = "fwd" | "back" | "left" | "right";

/** 들어오는 화면을 방향 쪽에서 밀어 넣는다. 나가는 화면은 그리지 않는다(빈 화면 없이 바로 바뀐다). */
export function enter(el: Element | null | undefined, dir: Direction, distance?: number) {
  if (!el || reducedMotion() || typeof (el as HTMLElement).animate !== "function") return;
  const px = distance ?? (dir === "left" || dir === "right" ? 16 : 24);
  const sign = dir === "back" || dir === "left" ? -1 : 1;
  const rtl = getComputedStyle(el).direction === "rtl" ? -1 : 1;
  (el as HTMLElement).animate(
    [
      { opacity: 0, transform: `translateX(${px * sign * rtl}px)` },
      { opacity: 1, transform: "none" },
    ],
    { duration: dir === "left" || dir === "right" ? 200 : 240, easing: EASE },
  );
}

// 탭 순서. 학교 탭은 학교가 없으면 게시판이 그 자리에 선다.
const TABS = [["home"], ["places"], ["school", "campus", "community"], ["info"]];
const tabAt = (route: string[]) => (route.length === 1 ? TABS.findIndex((names) => names.includes(route[0])) : -1);

// 지나온 주소들. 바로 전 주소로 돌아가면 뒤로 간 것이다(브라우저 뒤로가기도, 화면의 ← 버튼도).
const trail: string[] = [];

export function navDirection(from: string[], to: string[]): Direction {
  // Include the starting screen so the very first browser Back has an inverse transition.
  if (trail.length === 0) trail.push(from.join("/"));
  const key = to.join("/");
  const back = trail.length > 1 && trail[trail.length - 2] === key;
  if (back) trail.pop();
  else trail.push(key);
  if (trail.length > 50) trail.splice(0, trail.length - 50);
  const a = tabAt(from);
  const b = tabAt(to);
  if (a >= 0 && b >= 0 && a !== b) return b > a ? "right" : "left";
  if (back || to.length < from.length) return "back";
  return "fwd";
}
