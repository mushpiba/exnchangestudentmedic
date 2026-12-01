// 비급여 사전 고지 다국어 동의서(세 쪽 합본 3번). 의료법 제45조의 비급여 고지를 환자 언어로 돕는다.
// 흐름: 직원이 항목과 금액을 고름 → 기기를 환자에게 건넴 → 환자가 자기 언어로 읽고 서명 → 직원에게 돌려줌 → 인쇄.
// 환자의 이름·서명은 이 화면(메모리)에만 있고 저장하지 않는다. 보관이 필요하면 인쇄해 차트에 붙인다.
// 환자가 읽는 문장은 미리 번역한 고정 문장이다(결정 8). 직원이 직접 적은 항목 이름만 기기 번역을 시도한다(결정 12).
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Printer, RotateCcw } from "lucide-react";
import { KO, type MessageKey } from "../../i18n";
import { nativeName, koreanName, LOCALES, type Locale } from "../../i18n/locales";
import { href } from "../../app/router";
import { translateFromKorean } from "../../lib/translate";
import { today, useClinic } from "../../clinic/profile";
import { textIn, useDicts } from "../../clinic/lang";
import { LangGrid } from "../../clinic/LangPick";
import { Steps } from "../../clinic/Steps";
import { SignaturePad } from "../../clinic/SignaturePad";

export const PRESETS: { k: MessageKey; won: number }[] = [
  { k: "fee.noInsurance", won: 0 },
  { k: "fee.certEn", won: 20000 },
  { k: "fee.cert", won: 20000 },
  { k: "fee.opinion", won: 10000 },
  { k: "fee.records", won: 1000 },
  { k: "fee.flu", won: 40000 },
  { k: "fee.vaccine", won: 0 },
  { k: "fee.drip", won: 50000 },
  { k: "fee.ultrasound", won: 50000 },
  { k: "fee.manual", won: 50000 },
];

type Row = { k?: MessageKey; ko: string; won: number; on: boolean };
const won = (n: number) => n.toLocaleString("ko-KR");
const rtl = (l: Locale) => LOCALES.find((x) => x.code === l)?.rtl ?? false;

export function ClinicConsent() {
  const clinic = useClinic();
  const [rows, setRows] = useState<Row[]>(() => [
    ...PRESETS.map((p) => ({ k: p.k, ko: KO[p.k], won: p.won, on: false })),
    { ko: "", won: 0, on: false },
    { ko: "", won: 0, on: false },
  ]);
  const [locale, setLocale] = useState<Locale | null>(clinic.speaks[0] ?? null);
  const [phase, setPhase] = useState<"staff" | "patient" | "back" | "result">("staff");
  const [patient, setPatient] = useState("");
  const [sign, setSign] = useState("");
  const [agreed, setAgreed] = useState<boolean | null>(null);
  const [mt, setMt] = useState<Record<number, string>>({});
  const dicts = useDicts(locale ? [locale, "en-US"] : ["en-US"]);
  const chosen = rows.map((r, i) => ({ ...r, i })).filter((r) => r.on && r.ko.trim());
  const total = chosen.reduce((s, r) => s + (r.won || 0), 0);
  const onSign = useCallback((url: string) => setSign(url), []);

  // 직원이 적은 항목 이름은 환자 화면을 열 때 기기·서버 번역을 시도한다. 안 되면 한국어만 보인다.
  useEffect(() => {
    if (phase !== "patient" || !locale) return;
    let alive = true;
    chosen
      .filter((r) => !r.k)
      .forEach((r) =>
        translateFromKorean(r.ko, locale).then((t) => alive && t && setMt((prev) => ({ ...prev, [r.i]: t }))),
      );
    return () => {
      alive = false;
    };
    // 환자 화면을 열 때 한 번만.
  }, [phase, locale]);

  const L = (k: MessageKey, params?: Record<string, string | number>) => (locale ? textIn(dicts[locale], locale, k, params) : "");
  const itemName = (r: (typeof chosen)[number]) => (r.k ? L(r.k) : mt[r.i] ?? "");

  if (phase === "patient" && locale) {
    const dir = rtl(locale) ? "rtl" : "ltr";
    return (
      <div className="consent-patient" lang={locale} dir={dir}>
        <h1>{L("consent.title")}</h1>
        <p className="ko-under" lang="ko" dir="ltr">
          {KO["consent.title"]}
        </p>
        <p>{L("consent.intro")}</p>
        <table className="consent-items">
          <tbody>
            {chosen.map((r) => (
              <tr key={r.i}>
                <td>
                  {itemName(r) && <span>{itemName(r)}</span>}
                  <small lang="ko" dir="ltr">
                    {r.ko}
                  </small>
                </td>
                <td dir="ltr">{L("consent.won", { n: won(r.won) })}</td>
              </tr>
            ))}
            <tr className="sum">
              <th>{L("consent.total")}</th>
              <td dir="ltr">{L("consent.won", { n: won(total) })}</td>
            </tr>
          </tbody>
        </table>
        {(["consent.covered", "consent.uninsured", "consent.ask"] as MessageKey[]).map((k) => (
          <p key={k}>
            {L(k)}
            <small className="ko-under" lang="ko" dir="ltr">
              {KO[k]}
            </small>
          </p>
        ))}
        <p className="sign-label">{L("consent.sign")}</p>
        <SignaturePad onChange={onSign} label={L("consent.sign")} />
        <div className="consent-actions">
          <button
            type="button"
            className="primary"
            disabled={!sign}
            onClick={() => {
              setAgreed(true);
              setPhase("back");
            }}
          >
            {L("consent.agree")}
          </button>
          <button
            type="button"
            onClick={() => {
              setAgreed(false);
              setPhase("back");
            }}
          >
            {L("consent.decline")}
          </button>
        </div>
      </div>
    );
  }

  if (phase === "back" && locale) {
    return (
      <div className="consent-back">
        <p className="consent-handback" lang={locale} dir={rtl(locale) ? "rtl" : "ltr"}>
          {L("consent.done")}
        </p>
        <p lang="ko">직원에게 돌려주세요</p>
        <button type="button" className="primary" onClick={() => setPhase("result")}>
          직원 확인
        </button>
      </div>
    );
  }

  if (phase === "result" && locale) {
    return (
      <div className="clinic consent-result">
        <div className="no-print row">
          <button type="button" onClick={() => setPhase("staff")}>
            <ArrowLeft size={18} aria-hidden /> 항목 고치기
          </button>
          <button type="button" className="primary" onClick={() => window.print()}>
            <Printer size={18} aria-hidden /> 인쇄해 차트에 붙이기
          </button>
        </div>
        <article className="consent-paper">
          <h1>비급여 진료비용 사전 고지 확인서</h1>
          <p>
            {clinic.name || "의원"} · {today()} · 환자 언어 {koreanName(locale)}({nativeName(locale)})
            {patient && ` · 환자 ${patient}`}
          </p>
          <table className="consent-items">
            <tbody>
              {chosen.map((r) => (
                <tr key={r.i}>
                  <td>
                    {r.ko}
                    {itemName(r) && (
                      <small lang={locale} dir={rtl(locale) ? "rtl" : "ltr"}>
                        {itemName(r)}
                      </small>
                    )}
                  </td>
                  <td>{won(r.won)}원</td>
                </tr>
              ))}
              <tr className="sum">
                <th>합계</th>
                <td>{won(total)}원</td>
              </tr>
            </tbody>
          </table>
          <ul>
            {(["consent.intro", "consent.covered", "consent.uninsured"] as MessageKey[]).map((k) => (
              <li key={k}>
                {KO[k]}
                <small lang={locale} dir={rtl(locale) ? "rtl" : "ltr"}>
                  {L(k)}
                </small>
              </li>
            ))}
          </ul>
          <p className={"consent-decision " + (agreed ? "yes" : "no")}>
            환자의 선택: <strong>{agreed ? "금액을 확인했고 진료를 받겠다고 함" : "받지 않겠다고 함"}</strong>
          </p>
          {sign && agreed && <img className="consent-sign" src={sign} alt="환자 서명" />}
          <p className="muted small">
            환자에게 보인 외국어 문장은 미리 번역한 고정 문장입니다(LLM 번역 초안, 검수 전). 이 화면을 닫으면 내용과
            서명이 사라지며 NARU는 아무것도 저장하지 않습니다.
          </p>
        </article>
      </div>
    );
  }

  return (
    <div className="clinic">
      <Steps
        doneLabel="환자에게 건네기"
        onDone={() => {
          setSign("");
          setAgreed(null);
          setMt({});
          setPhase("patient");
        }}
        steps={[
          {
            title: "어떤 비급여 항목을 알릴까요?",
            lead: "금액은 우리 의원 비급여 고지 금액으로 고치세요. 아래 빈칸에는 목록에 없는 항목을 적습니다.",
            canNext: chosen.length > 0,
            body: (
              <div className="fee-rows">
                {rows.map((r, i) => (
                  <div className={"fee-row" + (r.on ? " on" : "")} key={i}>
                    <input
                      type="checkbox"
                      checked={r.on}
                      aria-label="이 항목 넣기"
                      onChange={() => setRows(rows.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))}
                    />
                    {r.k ? (
                      <span className="fee-name">{r.ko}</span>
                    ) : (
                      <input
                        className="fee-name"
                        value={r.ko}
                        placeholder="직접 적는 항목"
                        onChange={(e) =>
                          setRows(rows.map((x, j) => (j === i ? { ...x, ko: e.target.value, on: Boolean(e.target.value) } : x)))
                        }
                      />
                    )}
                    <input
                      className="fee-won"
                      inputMode="numeric"
                      value={r.won ? won(r.won) : ""}
                      placeholder="금액"
                      aria-label="금액(원)"
                      onChange={(e) => {
                        const n = Number(e.target.value.replace(/[^\d]/g, "")) || 0;
                        setRows(rows.map((x, j) => (j === i ? { ...x, won: n, on: true } : x)));
                      }}
                    />
                    <span className="fee-unit">원</span>
                  </div>
                ))}
                <p className="fee-total">
                  합계 <strong>{won(total)}원</strong>
                </p>
              </div>
            ),
          },
          {
            title: "환자가 읽을 언어를 고르세요",
            lead: "환자에게 직접 고르게 해도 됩니다. 국적으로 짐작하지 마세요.",
            canNext: Boolean(locale),
            body: <LangGrid value={locale} onChange={setLocale} first={clinic.speaks} />,
          },
          {
            title: "이제 기기를 환자에게 건네세요",
            lead: "환자는 자기 언어로 항목과 금액을 읽고, 동의하면 서명합니다. 끝나면 ‘직원에게 돌려주세요’가 뜹니다.",
            body: (
              <>
                <label className="field">
                  <span>환자 이름 또는 차트 번호(인쇄용, 저장하지 않음)</span>
                  <input value={patient} onChange={(e) => setPatient(e.target.value)} />
                </label>
                <dl className="summary">
                  <dt>항목</dt>
                  <dd>{chosen.map((r) => r.ko).join(", ")}</dd>
                  <dt>합계</dt>
                  <dd>{won(total)}원</dd>
                  <dt>환자 언어</dt>
                  <dd>{locale ? `${koreanName(locale)} · ${nativeName(locale)}` : "고르지 않음"}</dd>
                </dl>
                <p className="muted small">
                  설명 의무를 대신하지 않습니다. 환자가 질문하면 직원이 답해 주세요. 이 화면은 저장되지 않습니다.{" "}
                  <a href={href("clinic", "guide")}>
                    <RotateCcw size={14} aria-hidden /> 비급여·보험 안내 보기
                  </a>
                </p>
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
