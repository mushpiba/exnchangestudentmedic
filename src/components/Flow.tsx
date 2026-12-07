// 한 줄로 이어지는 흐름(증상 카드 문진, 의원의 단계 화면)의 틀(2026-12-07).
// 흐름 안에서는 앱의 위쪽 줄과 아래 탭을 숨기고, 맨 위에 '뒤로 · 진행 · 닫기' 한 줄만 둔다.
// 무엇을 하던 중인지 잃지 않게 하고, 화면을 질문 하나에 온전히 쓰려는 것이다.
import { useLayoutEffect } from "react";
import { ArrowLeft, Phone, X } from "lucide-react";

let depth = 0;

/** 이 화면이 떠 있는 동안 앱의 위쪽 줄과 탭을 숨긴다. */
export function useFlowMode(on = true) {
  useLayoutEffect(() => {
    if (!on) return;
    depth++;
    document.documentElement.classList.add("in-flow");
    return () => {
      depth--;
      if (!depth) document.documentElement.classList.remove("in-flow");
    };
  }, [on]);
}

export function FlowTop({
  onBack,
  backLabel,
  progress,
  progressLabel,
  close,
  closeLabel,
  sos = true,
}: {
  onBack?: () => void;
  backLabel: string;
  /** [지금, 전체]. 없으면 막대를 그리지 않는다(문진 전 준비 화면). */
  progress?: [number, number];
  progressLabel?: string;
  /** 닫으면 갈 주소. */
  close: string;
  closeLabel: string;
  /** 119 단추. 의원 쪽 흐름에는 두지 않는다. */
  sos?: boolean;
}) {
  const [n, total] = progress ?? [0, 0];
  return (
    <div className="flow-top">
      {onBack ? (
        <button type="button" className="flow-icon" onClick={onBack} aria-label={backLabel} title={backLabel}>
          <ArrowLeft className="flip" size={22} aria-hidden />
        </button>
      ) : (
        <span className="flow-icon" aria-hidden />
      )}
      <div className="flow-mid">
        {progress && (
          <>
            <div className="flow-bar" role="progressbar" aria-label={progressLabel} aria-valuemin={1} aria-valuemax={total} aria-valuenow={n}>
              <span style={{ width: Math.min(100, (n / Math.max(total, 1)) * 100) + "%" }} />
            </div>
            <span className="flow-count" aria-hidden>
              {n}/{total}
            </span>
          </>
        )}
      </div>
      {sos && (
        <a className="flow-sos" href="tel:119" aria-label="119">
          <Phone size={16} aria-hidden />
          119
        </a>
      )}
      <a className="flow-icon" href={close} aria-label={closeLabel} title={closeLabel}>
        <X size={22} aria-hidden />
      </a>
    </div>
  );
}

