// 환자의 답을 직원이 읽는 한국어로. 환자 휴대폰의 '직원에게 보여 주기'와 의원 환자 목록이 같은 모양을 쓴다.
// 숨·가슴·피 질문(DESK_URGENT)에 '예'가 있으면 맨 위 빨간 상자에 먼저 올린다. 점수를 매기거나 막지는 않는다(결정 26).
import { AlertTriangle } from "lucide-react";
import { KO } from "../i18n";
import { DESK_LINES, DESK_URGENT, type OwnLine } from "../content/desk";
import type { Answer } from "./server";

export type KoRow = { id: string; kind: "ask" | "tell"; ko: string; urgent: boolean };
export const ANSWER_KO: Record<Answer, string> = { yes: "예", no: "아니요", unknown: "모름" };

/** 질문지(줄 번호 + 직접 적은 줄)를 한국어 줄로. 줄 id는 답의 키와 같다("n번호", "o순서"). */
export function koRows(sheet: { picked: number[]; own: OwnLine[] }): KoRow[] {
  return [
    ...sheet.picked
      .filter((i) => DESK_LINES[i])
      .map((i) => ({ id: "n" + i, kind: DESK_LINES[i].kind, ko: KO[DESK_LINES[i].k], urgent: DESK_URGENT.has(DESK_LINES[i].k) })),
    ...(sheet.own ?? []).map((line, j) => ({ id: "o" + j, kind: line.kind, ko: line.ko, urgent: false })),
  ];
}

export const urgentRows = (rows: KoRow[], answers: Record<string, Answer | undefined>) =>
  rows.filter((r) => r.urgent && answers[r.id] === "yes");

export function KoreanAnswers({ rows, answers }: { rows: KoRow[]; answers: Record<string, Answer | undefined> }) {
  const urgent = urgentRows(rows, answers);
  return (
    <>
      {urgent.length > 0 && (
        <section className="sheet-urgent" aria-labelledby="sheet-urgent-title">
          <h2 id="sheet-urgent-title">
            <AlertTriangle size={20} aria-hidden /> 먼저 확인하세요
          </h2>
          <p>응급 신호일 수 있는 질문에 환자가 '예'라고 답했습니다.</p>
          <ul>
            {urgent.map((row) => (
              <li key={row.id}>
                <span className="sheet-q">{row.ko}</span>
                <strong className="sheet-a">예</strong>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="muted">환자가 자기 언어로 읽고 고른 답입니다. 중요한 내용은 한 번 더 확인하세요.</p>
      <ol className="sheet-answers">
        {rows.map((row, i) => {
          const a = answers[row.id];
          return (
            <li key={row.id}>
              <span className="sheet-num">{i + 1}</span>
              <span className="sheet-q">{row.ko}</span>
              {row.kind === "ask" ? (
                <strong className={"sheet-a " + (a ?? "none")}>{a ? ANSWER_KO[a] : "답하지 않음"}</strong>
              ) : (
                <span className="sheet-tag">안내</span>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}
