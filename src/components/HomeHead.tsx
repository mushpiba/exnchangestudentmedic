// 홈 맨 위(2026-12-07): 왼쪽에 인사, 오른쪽에 알림과 내 정보.
// 알림은 실제로 오는 것만 보여 준다. NARU에서 학생에게 오는 소식은 접수한 의원의 호출·질문·서류뿐이다.
import { useEffect, useState } from "react";
import { Bell, ChevronRight, Hospital, UserRound } from "lucide-react";
import { useI18n } from "../i18n";
import { href } from "../app/router";
import { getServer, myVisits, type MyVisit } from "../clinic/server";
import { campusAuth } from "../campus/api";
import { BottomSheet } from "./BottomSheet";

type Pending = { visit: MyVisit; clinic: string; open: number };

const RECENT_DAYS = 7;

/** 지난 일주일 안에 접수한 의원마다 아직 답하지 않은 호출·질문·서류 수. */
function usePending(): Pending[] {
  const [list, setList] = useState<Pending[]>([]);
  useEffect(() => {
    const visits = myVisits().filter((v) => Date.parse(v.at) > Date.now() - RECENT_DAYS * 86400000);
    if (!visits.length) return;
    let live = true;
    getServer()
      .then((server) =>
        Promise.all(
          visits.map((v) =>
            server
              .inbox(v.id, v.token)
              .then((box) => ({ visit: v, clinic: box.clinic.name || v.clinic, open: box.messages.filter((m) => !m.answeredAt && !m.answer).length }))
              .catch(() => ({ visit: v, clinic: v.clinic, open: 0 })),
          ),
        ),
      )
      .then((rows) => live && setList(rows))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return list;
}

export function HomeHead() {
  const { t } = useI18n();
  const pending = usePending();
  const [bell, setBell] = useState(false);
  const [name, setName] = useState("");
  useEffect(() => {
    let live = true;
    campusAuth()
      .then((auth) => {
        const now = auth.current();
        if (live && now.status === "member") setName(now.member.name ?? "");
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const open = pending.reduce((n, p) => n + p.open, 0);

  return (
    <header className="home-head">
      <div className="home-greet">
        <p>{t("home.greet")}</p>
        <h1 dir="auto">{name || t("home.greetSub")}</h1>
      </div>
      <button type="button" className="home-round" onClick={() => setBell(true)} aria-label={open ? t("home.bellCount", { n: open }) : t("home.bell")}>
        <Bell size={20} aria-hidden />
        {open > 0 && <span className="home-dot" aria-hidden>{open}</span>}
      </button>
      <a className="home-round home-me" href={href("me")} aria-label={t("me.title")} title={t("me.title")}>
        {name ? <span aria-hidden>{[...name][0]}</span> : <UserRound size={20} aria-hidden />}
      </a>
      {bell && (
        <BottomSheet title={t("home.bell")} onClose={() => setBell(false)}>
          {pending.length ? (
            <ul className="rows bell-rows">
              {pending.map((p) => (
                <li key={p.visit.id}>
                  <a className="item" href={href("v", p.visit.id)}>
                    <Hospital size={22} aria-hidden />
                    <span className="item-text">
                      <span className="item-title" lang="ko">
                        {p.clinic}
                      </span>
                      <span className="item-sub">{p.open ? t("home.bellOpen", { n: p.open }) : t("home.bellQuiet")}</span>
                    </span>
                    <ChevronRight className="flip" size={20} aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <div className="bell-empty">
              <Bell size={28} aria-hidden />
              <strong>{t("home.bellEmpty")}</strong>
              <p className="muted">{t("home.bellEmptySub")}</p>
                <p>{t("ux.qr")}</p>
                <a className="button" href={href("card")} onClick={() => setBell(false)}>{t("card.show")} · {t("nav.card")}</a>
            </div>
          )}
        </BottomSheet>
      )}
    </header>
  );
}
