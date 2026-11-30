// 월간 준비 상태·언어별 리포트(세 쪽 합본 10번). 유입 수가 아니라 ‘받을 수 있는 상태’를 보여 주는 리포트다.
// 환자 수·방문 수·질문지 사용 횟수는 담지 않는다. 결정 2는 ‘질문지 사용 횟수, 언어 분포’까지 허용하지만,
// 의원별 사용 1회가 사실상 환자 1명이라 변호사 확인 전까지는 넣지 않는다(서버도 없다). 이 기기의 기록만 쓴다.
import { useState } from "react";
import { Printer } from "lucide-react";
import { href } from "../../app/router";
import { koreanName, nativeName } from "../../i18n/locales";
import { DESK_GROUPS, decodeOwn, deskIndex, encodeOwn } from "../../content/desk";
import { READY_COUNT, READY_GROUPS } from "../../content/ready";
import { readReadyDone, today, useClinic } from "../../clinic/profile";
import { PATIENT_LOCALES } from "../../clinic/lang";

const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
const BBB_MISSING = ["uz", "kk", "ky"];

export function ClinicReport() {
  const c = useClinic();
  const [month, setMonth] = useState(today().slice(0, 7));
  const done = readReadyDone();
  const now = today();
  const ownLines = c.sheet ? decodeOwn(encodeOwn(c.sheet.own)).length : 0;
  const has = (title: string) => {
    const g = DESK_GROUPS.find((x) => x.title === title)!;
    return Boolean(c.sheet && g.keys.some((k) => c.sheet!.picked.includes(deskIndex(k))));
  };
  const trainedThisMonth = c.trained.filter((t) => t.at.startsWith(month));
  const lastTrained = c.trained.map((t) => t.at).sort().pop() ?? "";

  const todo: string[] = [];
  if (!c.sheet) todo.push("접수 질문지를 만들고 QR을 접수대에 둡니다.");
  if (!c.kitAt) todo.push("원내 표식 키트를 인쇄해 문과 접수대에 붙입니다.");
  else if (days(c.kitAt, now) > 180) todo.push(`표식 키트를 인쇄한 지 ${days(c.kitAt, now)}일 지났습니다. 떨어지거나 바랜 것이 없는지 보고 다시 인쇄합니다.`);
  if (!lastTrained || days(lastTrained, now) > 90) todo.push("새 직원 10분 교육을 한 번 합니다(최근 90일 안에 기록이 없습니다).");
  if (c.phoneInterp) todo.push("전화 통역(1588-5644)을 직원이 한 번 걸어 봅니다.");
  for (const g of READY_GROUPS)
    for (const i of g.items) if (!done.includes(i.id) && todo.length < 9) todo.push(`점검: ${i.label}`);

  return (
    <div className="clinic report">
      <div className="no-print">
        <h1>월간 준비 상태 리포트</h1>
        <p className="muted">
          이 기기에 남은 설정·점검·교육 기록으로 만듭니다. 환자 수와 방문 수는 담지 않습니다 — 유입 수가 아니라 준비
          상태를 보는 리포트입니다.
        </p>
        <div className="row">
          <label className="field inline">
            <span>기준 월</span>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </label>
          <button type="button" className="primary" onClick={() => window.print()}>
            <Printer size={18} aria-hidden /> 인쇄
          </button>
        </div>
        {!c.setupAt && (
          <p className="clinic-answer">
            첫 설정을 하지 않아 빈칸이 많습니다. <a href={href("clinic", "start")}>첫 설정 하기</a>
          </p>
        )}
      </div>

      <article className="report-paper">
        <header>
          <h1>외국어 환자 응대 준비 상태 · {month.replace("-", "년 ")}월</h1>
          <p>
            {c.name || "의원"} · 작성 {now}
          </p>
        </header>

        <section>
          <h2>1. 언어별 응대 준비</h2>
          <table>
            <thead>
              <tr>
                <th>언어</th>
                <th>직원이 말함</th>
                <th>화면 문답(질문지)</th>
                <th>전화 통역</th>
              </tr>
            </thead>
            <tbody>
              {PATIENT_LOCALES.map((l) => (
                <tr key={l}>
                  <th>
                    {koreanName(l)} <small>{nativeName(l)}</small>
                  </th>
                  <td>{c.speaks.includes(l) ? "가능" : "—"}</td>
                  <td>{c.sheet ? "가능" : "질문지 없음"}</td>
                  <td>{!c.phoneInterp ? "안 씀" : BBB_MISSING.includes(l) ? "bbb에 없음" : "bbb 목록 확인"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small">
            화면 문답은 16개 언어 모두 미리 번역된 문장입니다(LLM 초안, 원어민 검수 전). bbb 코리아는 20개 언어를
            지원하며 우즈베크어·카자흐어·키르기스어는 없습니다.
          </p>
        </section>

        <section>
          <h2>2. 질문지와 인쇄물</h2>
          <dl>
            <dt>접수 질문지</dt>
            <dd>
              {c.sheet
                ? `${c.sheetAt} 만듦 · 목록 ${c.sheet.picked.length}줄 + 직접 적은 줄 ${ownLines}줄`
                : "아직 없음"}
            </dd>
            <dt>검진·예방접종 질문</dt>
            <dd>
              국가건강검진 {has("국가건강검진") ? "들어 있음" : "없음"} · 예방접종 예진 {has("예방접종 예진") ? "들어 있음" : "없음"}
            </dd>
            <dt>원내 표식 키트</dt>
            <dd>{c.kitAt ? `${c.kitAt} 인쇄` : "인쇄 기록 없음"}</dd>
          </dl>
        </section>

        <section>
          <h2>3. 받을 수 있는 상태 점검</h2>
          <p>
            <strong>
              {done.length} / {READY_COUNT}
            </strong>{" "}
            확인
          </p>
          <ul className="report-groups">
            {READY_GROUPS.map((g) => (
              <li key={g.title}>
                {g.title} {g.items.filter((i) => done.includes(i.id)).length}/{g.items.length}
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>4. 직원 교육</h2>
          <p>
            이번 달 {trainedThisMonth.length}명
            {trainedThisMonth.length > 0 && ` (${trainedThisMonth.map((t) => `${t.name} ${t.at}`).join(", ")})`} · 누적{" "}
            {c.trained.length}명 · 마지막 교육 {lastTrained || "없음"}
          </p>
        </section>

        <section>
          <h2>5. 다음 달 할 일</h2>
          <ol>
            {todo.length ? todo.map((t) => <li key={t}>{t}</li>) : <li>모두 되어 있습니다.</li>}
          </ol>
        </section>

        <p className="small">
          이 리포트는 준비 상태 지표만 담습니다. 환자 수, 방문·예약 건수, 질문지 사용 횟수는 담지 않으며 NARU의 이용료는
          이것들과 연동되지 않습니다.
        </p>
      </article>
    </div>
  );
}
