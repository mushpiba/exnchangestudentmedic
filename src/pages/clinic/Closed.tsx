// 임시 휴진(2026-12-02). 의원이 직접 켜고 끈다. 의원 설정에 들어가 계정에 올라가고, NARU가 지도 자리와 연결한 의원이면
// 환자 지도의 그 자리에 '휴진'이 보인다(supabase/clinic_v3.sql의 map_closures). 지도 자리는 의원이 고르지 않고 NARU가
// 지도 등록 신청을 처리할 때 넣는다 — 다른 의원 자리를 휴진으로 표시하지 못하게. 유료 여부와 상관없이 모든 의원에 같다(결정 3).
import { useEffect, useState } from "react";
import { CalendarCheck, CalendarOff, MapPin } from "lucide-react";
import { href } from "../../app/router";
import { useAccount } from "../../clinic/account";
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
  const { clinic: row, test } = useAccount();
  const today = seoulDay();
  const on = closedOn(c, today);
  const [placeName, setPlaceName] = useState("");
  useEffect(() => {
    const id = row?.mapPlace;
    if (!id) return;
    // 지도 자료는 지도 화면과 같이 따로 불러온다. 심평원 자료가 먼저, 예전 OpenStreetMap 기록이 그다음(PlaceMap과 같은 순서).
    Promise.all([import("../../content/hira-places.json"), import("../../content/osm-places.json")]).then(([hira, osm]) =>
      setPlaceName([...hira.default.places, ...osm.default.places].find((p) => p.id === id)?.name ?? id),
    );
  }, [row?.mapPlace]);
  const last = seoulDay(new Date(Date.now() + 60 * 86400000));

  return (
    <div className="clinic">
      <h1>임시 휴진</h1>
      <p className="muted">
        휴진을 켜면 NARU 환자 지도의 우리 의원 자리에 '휴진'이 보입니다. 환자에게는 '가기 전에 전화로 확인하세요'가 함께
        보입니다. 고른 날이 지나면 저절로 꺼집니다.
      </p>

      <div className="account-card">
        <p>
          <strong>{on ? `${koDay(c.closedFrom)}부터 ${koDay(c.closedUntil)}까지 휴진으로 표시 중` : "지금은 진료하는 것으로 보입니다"}</strong>
        </p>
        <div className="row">
          {on ? (
            <button type="button" className="primary" onClick={() => saveClinic({ closedFrom: "", closedUntil: "" })}>
              <CalendarCheck size={18} aria-hidden /> 휴진 끝내기
            </button>
          ) : (
            <button type="button" className="primary" onClick={() => saveClinic({ closedFrom: today, closedUntil: today })}>
              <CalendarOff size={18} aria-hidden /> 오늘 휴진으로 표시
            </button>
          )}
        </div>
        <label className="field">
          <span>언제까지 휴진하나요?</span>
          <input
            type="date"
            min={today}
            max={last}
            value={on ? c.closedUntil : ""}
            onChange={(e) => {
              const until = e.target.value;
              if (until && until >= today && until <= last) saveClinic({ closedFrom: on ? c.closedFrom : today, closedUntil: until });
            }}
          />
          <small className="muted">오늘부터 고른 날까지 휴진으로 보입니다. 60일 안에서 고릅니다.</small>
        </label>
      </div>

      <section className="settings-group">
        <h2>지도에 보이는 자리</h2>
        {row?.mapPlace ? (
          <p>NARU가 지도의 '{placeName}' 자리와 연결했습니다.</p>
        ) : (
          <>
            <p>아직 지도 자리와 연결되지 않아 지도에는 보이지 않습니다.</p>
            <p className="muted small">
              구글·네이버 다국어 등록을 NARU에 맡기면 지도 자리도 함께 연결합니다. 다른 의원 자리를 잘못 고르지 않도록 NARU가
              확인하고 연결합니다.
            </p>
            <a className="button" href={href("clinic", "listing")}>
              <MapPin size={18} aria-hidden /> 구글·네이버 다국어 등록
            </a>
          </>
        )}
        {test && row?.mapPlace && <p className="muted small">테스트 계정은 지도에 있는 실제 의원 자리를 빌려 씁니다. 이 브라우저 안에서만 보입니다.</p>}
      </section>

      <p className="muted small">휴진 표시는 유료 여부와 상관없이 모든 의원에 같습니다. NARU는 의원을 추천하거나 위로 올리지 않습니다.</p>
    </div>
  );
}
