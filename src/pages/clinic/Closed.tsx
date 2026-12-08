import { href } from "../../app/router";
import { saveClinic, useClinic } from "../../clinic/profile";
import { seoulDay } from "../../clinic/server";

/** 그날(한국 날짜) 휴진으로 표시 중인지. */
export const closedOn = (c: { closedFrom: string; closedUntil: string }, day = seoulDay()) =>
  !!c.closedFrom && !!c.closedUntil && c.closedFrom <= day && c.closedUntil >= day;

/** "2026-12-24" -> "12월 24일" */
export const koDay = (d: string) => {
  const [, m, day] = d.split("-").map(Number);
  return `${m}월 ${day}일`;
};

export function ClinicClosed() {
  const c = useClinic();
  const scheduled = c.closedFrom && c.closedUntil >= seoulDay();
  return (
    <div className="clinic">
      <h1>기존 휴진 표시</h1>
      {scheduled ? <section className="account-card">
        <p>{koDay(c.closedFrom)}부터 {koDay(c.closedUntil)}까지</p>
        <button onClick={() => saveClinic({ closedFrom: "", closedUntil: "" })}>휴진 표시 해제</button>
      </section> : <p>등록된 휴진 일정이 없습니다.</p>}
      <a className="button" href={href("clinic", "settings")}>설정으로 돌아가기</a>
    </div>
  );
}
