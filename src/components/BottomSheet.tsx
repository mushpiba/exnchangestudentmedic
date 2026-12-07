// 아래에서 올라오는 시트(2026-12-07). 기준은 codex/uiux-research-2026-12-06/03_인터랙션_명세.md:
// 높이는 내용만큼, 길면 화면의 85%에서 안쪽만 스크롤한다. 300ms로 올라오고 220ms로 내려간다.
// Escape, 배경 누르기, 휴대폰 뒤로가기, 손잡이를 아래로 끌기 모두 시트부터 닫는다.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { useI18n } from "../i18n";
import { reducedMotion } from "../lib/motion";

let seq = 0;

export function BottomSheet({
  title,
  onClose,
  children,
  className = "",
}: {
  title: ReactNode;
  /** 닫는 움직임이 끝난 뒤 불린다. 여기서 시트를 그리지 않게 하면 된다. */
  onClose: () => void;
  /** 함수로 주면 close를 받는다. 시트 안의 버튼이 고른 뒤 시트를 닫을 때 쓴다. */
  children: ReactNode | ((close: () => void) => ReactNode);
  className?: string;
}) {
  const { t } = useI18n();
  const ref = useRef<HTMLDialogElement>(null);
  const [id] = useState(() => "bsheet-" + ++seq);
  const closing = useRef(false);
  const alive = useRef(true);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closeRef = useRef<() => void>(() => {});

  useEffect(() => {
    const d = ref.current!;
    alive.current = true;
    const opener = document.activeElement as HTMLElement | null;
    if (!d.open) d.showModal();
    // 휴대폰 뒤로가기가 화면이 아니라 시트를 닫도록, 같은 주소로 한 칸을 쌓아 둔다.
    if (history.state?.naruSheet !== id) history.pushState({ naruSheet: id }, "");

    const finish = () => {
      if (d.open) d.close();
      onCloseRef.current();
      opener?.focus?.({ preventScroll: true });
    };
    const slideOut = () => {
      if (closing.current) return;
      closing.current = true;
      if (reducedMotion()) return finish();
      d.classList.add("is-closing");
      let done = false;
      const end = () => {
        if (done) return;
        done = true;
        finish();
      };
      d.addEventListener("animationend", end, { once: true });
      setTimeout(end, 320);
    };
    const onPop = () => slideOut();
    window.addEventListener("popstate", onPop);
    closeRef.current = () => (history.state?.naruSheet === id ? history.back() : slideOut());

    return () => {
      window.removeEventListener("popstate", onPop);
      alive.current = false;
      // 다른 화면으로 넘어가며 시트가 사라졌다면 쌓아 둔 칸을 걷는다. 개발 중 StrictMode의 재실행은 건너뛴다.
      setTimeout(() => {
        if (!alive.current && !closing.current && history.state?.naruSheet === id) history.back();
      }, 0);
    };
  }, []);

  // 손잡이(제목 줄)를 아래로 끌어 닫기. 80px 또는 시트 높이의 25%를 넘기면 닫힌다.
  const drag = useRef<{ y: number; dy: number } | null>(null);
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return;
    drag.current = { y: e.clientY, dy: 0 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag.current || !ref.current) return;
    drag.current.dy = Math.max(0, e.clientY - drag.current.y);
    ref.current.style.transform = `translateY(${drag.current.dy}px)`;
  };
  const onUp = () => {
    const d = ref.current;
    const g = drag.current;
    drag.current = null;
    if (!d || !g) return;
    if (g.dy > Math.min(80, d.offsetHeight * 0.25)) {
      d.style.setProperty("--drag", g.dy + "px");
      d.style.transform = "";
      closeRef.current();
    } else {
      d.style.transition = "transform 0.16s ease-out";
      d.style.transform = "";
      setTimeout(() => d && (d.style.transition = ""), 180);
    }
  };

  return (
    <dialog
      ref={ref}
      className={"bsheet " + className}
      aria-labelledby={id + "-title"}
      onCancel={(e) => {
        e.preventDefault();
        closeRef.current();
      }}
      onClick={(e) => e.target === e.currentTarget && closeRef.current()}
    >
      <div className="bsheet-grab" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <span className="bsheet-handle" aria-hidden />
        <div className="bsheet-head">
          <h2 id={id + "-title"}>{title}</h2>
          <button type="button" className="bsheet-x" onClick={() => closeRef.current()} aria-label={t("common.close")}>
            <X size={22} aria-hidden />
          </button>
        </div>
      </div>
      <div className="bsheet-body">{typeof children === "function" ? children(() => closeRef.current()) : children}</div>
    </dialog>
  );
}
