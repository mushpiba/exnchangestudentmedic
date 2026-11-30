// 받을 수 있는 상태 점검. 처음에는 한 장씩 넘기고(했어요 / 아직이에요), 다 본 뒤에는 목록으로 다시 본다.
// 체크는 이 기기에만 남는다. 어디로도 보내지 않으므로 의원 정보가 밖으로 나가지 않는다.
import { useState } from "react";
import { Check, ChevronDown, LayoutList, SquareStack } from "lucide-react";
import { href } from "../../app/router";
import { READY_COUNT, READY_GROUPS } from "../../content/ready";
import { READY_KEY, readReadyDone } from "../../clinic/profile";

const DISCLAIMER = "NARU가 정리한 공개 자료이며 법률 자문이 아닙니다. 실제 판단은 변호사와 관할 보건소에 확인하세요.";

const ITEMS = READY_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.title })));

function useDone() {
  const [done, setDone] = useState<string[]>(readReadyDone);
  const set = (id: string, on: boolean) =>
    setDone((prev) => {
      const next = on ? [...new Set([...prev, id])] : prev.filter((x) => x !== id);
      try {
        localStorage.setItem(READY_KEY, JSON.stringify(next));
      } catch {
        /* 사생활 보호 모드: 이 탭에서만 기억한다 */
      }
      return next;
    });
  return [done, set] as const;
}

export function ClinicReady() {
  const [done, set] = useDone();
  const [mode, setMode] = useState<"cards" | "list">(() => (readReadyDone().length >= READY_COUNT ? "list" : "cards"));
  // 아직 안 한 것부터 보여 준다.
  const [at, setAt] = useState(() => Math.max(0, ITEMS.findIndex((i) => !readReadyDone().includes(i.id))));
  const item = ITEMS[at];
  const finished = at >= ITEMS.length;

  const answer = (yes: boolean) => {
    if (item) set(item.id, yes || done.includes(item.id));
    setAt((n) => n + 1);
  };

  return (
    <div className="clinic">
      <div className="clinic-head-row">
        <h1>받을 수 있는 상태 점검</h1>
        <div className="seg2" role="group" aria-label="보는 방식">
          <button type="button" aria-pressed={mode === "cards"} onClick={() => setMode("cards")}>
            <SquareStack size={16} aria-hidden /> 한 장씩
          </button>
          <button type="button" aria-pressed={mode === "list"} onClick={() => setMode("list")}>
            <LayoutList size={16} aria-hidden /> 목록
          </button>
        </div>
      </div>
      <p className="clinic-progress" aria-live="polite">
        <strong>
          {done.length} / {READY_COUNT}
        </strong>{" "}
        확인했습니다
      </p>

      {mode === "cards" ? (
        finished ? (
          <section className="ready-card done">
            <h2>한 바퀴 다 봤습니다</h2>
            <p>
              {READY_COUNT - done.length
                ? `아직 ${READY_COUNT - done.length}가지가 남았습니다. 남은 것은 월간 리포트의 ‘다음 달 할 일’에도 나옵니다.`
                : "모두 확인했습니다. 월간 리포트에서 준비 상태를 인쇄할 수 있습니다."}
            </p>
            <div className="row">
              <button type="button" onClick={() => setAt(Math.max(0, ITEMS.findIndex((i) => !done.includes(i.id))))}>
                남은 것만 다시 보기
              </button>
              <button type="button" onClick={() => setMode("list")}>
                목록으로 보기
              </button>
              <a className="row-link" href={href("clinic", "report")}>
                월간 리포트 →
              </a>
            </div>
          </section>
        ) : (
          <section className="ready-card" key={item.id}>
            <p className="ready-group">
              {item.group} · {at + 1} / {ITEMS.length}
            </p>
            <h2>{item.label}</h2>
            <p className="muted">{item.how}</p>
            <div className="ready-actions">
              <button type="button" onClick={() => answer(false)}>
                아직이에요
              </button>
              <button type="button" className="primary" onClick={() => answer(true)}>
                <Check size={18} aria-hidden /> 했어요
              </button>
            </div>
            {done.includes(item.id) && <p className="muted small">이미 확인한 항목입니다.</p>}
          </section>
        )
      ) : (
        <>
          <p className="clinic-answer">
            국내에 살면서 외국인등록을 하고 건강보험에 가입한 환자만 본다면{" "}
            <strong>유치의료기관 등록은 필요하지 않습니다.</strong> 유학생과 외국인 주민은 대부분 여기에 해당합니다.
            1분 자가진단은 <a href={href("clinic", "guide", "check")}>행정 안내</a>에 있습니다.
          </p>
          {READY_GROUPS.map((group) => {
            const n = group.items.filter((i) => done.includes(i.id)).length;
            return (
              <details className="clinic-fold" key={group.title}>
                <summary>
                  <span className="fold-title">{group.title}</span>
                  <span className={"fold-count" + (n === group.items.length ? " full" : "")}>
                    {n} / {group.items.length}
                  </span>
                  <ChevronDown className="fold-chev" size={18} aria-hidden />
                </summary>
                <p className="muted small fold-note">{group.note}</p>
                <div className="clinic-picks">
                  {group.items.map((it) => {
                    const on = done.includes(it.id);
                    return (
                      <label key={it.id} className={"clinic-pick" + (on ? " on" : "")}>
                        <input type="checkbox" checked={on} onChange={() => set(it.id, !on)} />
                        <span className="clinic-pick-text">
                          <span className="pick-label">{it.label}</span>
                          <small>{it.how}</small>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </details>
            );
          })}
        </>
      )}

      <p className="muted small">{DISCLAIMER}</p>
    </div>
  );
}
