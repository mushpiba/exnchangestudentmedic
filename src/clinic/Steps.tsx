// 한 화면에 한 가지씩 넘기는 틀. 의원이 처음 하는 일(설정, 질문지, 점검, 교육)은 모두 이것으로 보여 준다.
// 긴 페이지 하나에 다 펼치면 바쁜 접수대에서는 어디까지 했는지 잃어버린다.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { href } from "../app/router";
import { useFlowMode } from "../components/Flow";

export type Step = {
  /** 화면 제목. 질문이나 할 일 하나. */
  title: string;
  lead?: ReactNode;
  /** 화면 내용. 함수로 주면 다른 화면으로 건너뛰는 go를 받는다(예: 요약의 연필 → 그 묶음). */
  body?: ReactNode | ((go: (to: number) => void) => ReactNode);
  /** 다음 버튼 글. 없으면 '다음'. */
  next?: string;
  /** 다음 버튼이 바로 다음 화면이 아니라 이 번호의 화면으로 간다(예: 한 묶음만 고치고 요약으로). */
  nextTo?: number;
  /** false면 다음으로 못 넘어간다(필수 선택이 비었을 때). */
  canNext?: boolean;
  /** 이 화면 안의 버튼이 스스로 넘기면(예: 퀴즈 답) 아래 다음 버튼을 숨긴다. */
  hideNext?: boolean;
};

export function Steps({
  steps,
  onDone,
  doneLabel = "끝내기",
  start = 0,
  onStep,
  exit = href("clinic"),
}: {
  steps: Step[];
  onDone: () => void;
  doneLabel?: string;
  start?: number;
  onStep?: (i: number) => void;
  /** 닫기(X)로 갈 주소. 이 흐름 동안 위쪽 줄은 숨는다. null이면 위쪽 줄을 그대로 둔다(로그인·첫 설정처럼 다른 출구가 없는 곳). */
  exit?: string | null;
}) {
  useFlowMode(exit !== null);
  const [at, setAt] = useState(Math.min(start, steps.length - 1));
  const [dir, setDir] = useState<"fwd" | "back">("fwd");
  const title = useRef<HTMLHeadingElement>(null);
  const i = Math.min(at, steps.length - 1);
  const step = steps[i];
  const last = i === steps.length - 1;

  useEffect(() => {
    window.scrollTo({ top: 0 });
    title.current?.focus({ preventScroll: true });
    onStep?.(i);
  }, [i]);

  const go = (to: number) => {
    setDir(to > i ? "fwd" : "back");
    setAt(to);
  };

  return (
    <div className="steps">
      <div className="steps-top">
        {exit !== null && (
          <a className="flow-icon" href={exit} aria-label="닫기" title="닫기">
            <X size={22} aria-hidden />
          </a>
        )}
        <div
          className="steps-bar"
          role="progressbar"
          aria-label="진행"
          aria-valuemin={1}
          aria-valuemax={steps.length}
          aria-valuenow={i + 1}
        >
          {steps.map((_, j) => (
            <span key={j} className={j < i ? "done" : j === i ? "now" : ""} />
          ))}
        </div>
        <p className="steps-count">
          {i + 1} / {steps.length}
        </p>
      </div>
      <section className={"steps-card " + dir} key={i}>
        <h1 ref={title} tabIndex={-1}>
          {step.title}
        </h1>
        {step.lead && <div className="steps-lead">{step.lead}</div>}
        {typeof step.body === "function" ? step.body(go) : step.body}
      </section>
      <div className="steps-actions">
        {i > 0 ? (
          <button type="button" onClick={() => go(i - 1)}>
            <ArrowLeft size={18} aria-hidden /> 이전
          </button>
        ) : (
          <span />
        )}
        {!step.hideNext && (
          <button
            type="button"
            className="primary"
            disabled={step.canNext === false}
            onClick={() => (last ? onDone() : go(step.nextTo ?? i + 1))}
          >
            {last ? (
              <>
                <Check size={18} aria-hidden /> {doneLabel}
              </>
            ) : (
              <>
                {step.next ?? "다음"} <ArrowRight size={18} aria-hidden />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

/** 여러 개 고르는 칩 앞의 네모. 고르면 칩이 올리브로 차고 네모에 체크가 선다(CSS가 칩의 상태를 본다). */
export function ChipBox() {
  return (
    <span className="chip-box" aria-hidden>
      <Check />
    </span>
  );
}

/** 크게 누르는 선택지 하나. 단계 화면 안에서 고르기·답하기에 쓴다. */
export function Choice({
  on,
  onClick,
  title,
  note,
  icon,
  role = "radio",
}: {
  on: boolean;
  onClick: () => void;
  title: ReactNode;
  note?: ReactNode;
  icon?: ReactNode;
  role?: "radio" | "checkbox";
}) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={on}
      className={"choice" + (on ? " on" : "")}
      onClick={onClick}
    >
      {icon && <span className="choice-icon">{icon}</span>}
      <span className="choice-text">
        <strong>{title}</strong>
        {note && <small>{note}</small>}
      </span>
      <span className="choice-tick" aria-hidden>
        {on && <Check size={16} />}
      </span>
    </button>
  );
}
