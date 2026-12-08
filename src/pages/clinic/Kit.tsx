// 원내 표식 키트(세 쪽 합본 6번)와 전화 통역 연결 카드(13번). 웹 도구가 있어도 문과 접수대에 물리적인 표시가
// 없으면 쓰이지 않는다. 응대 수준을 ‘직원이 말함 / 화면 문답 / 전화 통역’ 세 단계로 나눠 보여 준다.
// 할인·이벤트 같은 유인 문구는 넣지 않는다(내지 않기로 한 것).
// 모든 크기는 종이 너비(cqw) 기준이라, 화면 미리보기와 A4 인쇄가 같은 비율로 나온다.
import { useClinicLanguages } from "../../clinic/reviewedLanguages";
import { useEffect, useState } from "react";
import { MessagesSquare, Monitor, Phone, Printer } from "lucide-react";
import QRCode from "qrcode";
import { href } from "../../app/router";
import { KO, type MessageKey } from "../../i18n";
import { LOCALES, nativeName, type Locale } from "../../i18n/locales";
import { encodeOwn, encodeSheet } from "../../content/desk";
import { useAccount } from "../../clinic/account";
import { appBase, saveClinic, today, useClinic } from "../../clinic/profile";
import { PATIENT_LOCALES, textIn, useDicts } from "../../clinic/lang";

const PAGES = [
  { id: "poster", title: "접수대 QR 안내문", note: "A4 1장. 16개 언어로 ‘이 QR을 찍으세요’." },
  { id: "levels", title: "응대 수준 표식", note: "A4 1장. 직원이 말함 / 화면 문답 / 전화 통역." },
  { id: "door", title: "출입문 스티커", note: "A4에 2장. 문이나 창에 붙입니다." },
  { id: "signs", title: "방향 표지", note: "A4에 6장. 접수·수납·진료실·주사실·엑스레이실·화장실." },
  { id: "phone", title: "전화 통역 카드", note: "A4 1장. 통역 연결 방법과 다국어 안내." },
] as const;

const SIGNS: MessageKey[] = ["sign.reception", "sign.payment", "sign.exam", "sign.injection", "sign.xray", "sign.toilet"];
const rtl = (l: Locale) => LOCALES.find((x) => x.code === l)?.rtl ?? false;

export function ClinicKit() {
  const clinic = useClinic();
  const spokenLanguages = useClinicLanguages();
  const dicts = useDicts(PATIENT_LOCALES);
  const [pick, setPick] = useState<string[]>(() =>
    PAGES.map((p) => p.id).filter((id) => id !== "phone" || clinic.phoneInterp),
  );
  const [preview, setPreview] = useState("");
  const sheets = PAGES.filter((p) => pick.includes(p.id));
  const shown = sheets.find((p) => p.id === preview) ?? sheets[0];
  const [qr, setQr] = useState("");

  const account = useAccount();
  // 계정이 있으면 계정 QR(질문지를 고쳐도 그대로). 없으면 고른 질문이 든 주소.
  const url = account.active && account.clinic
    ? appBase() + href("c", account.clinic.code)
    : clinic.sheet
    ? appBase() +
      (encodeOwn(clinic.sheet.own)
        ? href("q", encodeSheet(clinic.sheet.picked), encodeOwn(clinic.sheet.own))
        : href("q", encodeSheet(clinic.sheet.picked)))
    : "";

  useEffect(() => {
    if (!url) return;
    let alive = true;
    QRCode.toDataURL(url, { width: 600, margin: 1, errorCorrectionLevel: "M" }).then((src) => alive && setQr(src));
    return () => {
      alive = false;
    };
  }, [url]);

  // 직원이 말하는 언어를 앞에, 그다음 나머지. 표지처럼 칸이 좁은 곳은 앞의 몇 개만 쓴다.
  const order = [...spokenLanguages, ...PATIENT_LOCALES.filter((l) => !spokenLanguages.includes(l))];
  const line = (l: Locale, key: MessageKey, params?: Record<string, string | number>) => textIn(dicts[l], l, key, params);
  const loaded = Object.keys(dicts).length > 0;
  const name = clinic.name || "우리 의원";

  return (
    <div className="clinic kit">
      <div className="no-print">
        <h1>원내 표식 키트</h1>
        {!url && (
          <p className="clinic-answer">
            아직 접수 질문지가 없어서 QR 자리가 비어 있습니다. <a href={href("clinic", "sheet")}>질문지를 먼저 만드세요.</a>
          </p>
        )}
        <div className="kit-picks">
          {PAGES.map((p) => {
            const on = pick.includes(p.id);
            return (
              <label key={p.id} className={"clinic-pick" + (on ? " on" : "")}>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => setPick(on ? pick.filter((x) => x !== p.id) : [...pick, p.id])}
                />
                <span className="clinic-pick-text">
                  <span className="pick-label">{p.title}</span>
                  <small>{p.note}</small>
                </span>
              </label>
            );
          })}
        </div>
        <div className="row">
          <button
            type="button"
            className="primary"
            disabled={!pick.length || !loaded}
            onClick={() => {
              saveClinic({ kitAt: today() });
              window.print();
            }}
          >
            <Printer size={18} aria-hidden /> 고른 {pick.length}장 인쇄
          </button>
          {clinic.kitAt && <span className="muted small">마지막 인쇄 {clinic.kitAt}</span>}
        </div>
        <p className="muted small">
          외국어 문구는 원어민 검수 전입니다.
        </p>
        {shown && <label className="field kit-preview-select">
          <span>인쇄 미리보기</span>
          <select value={shown.id} onChange={(e) => setPreview(e.target.value)}>
            {sheets.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </label>}
      </div>

      <div className="kit-pages">
      {pick.includes("poster") && (
        <article className="kit-page poster" data-preview={shown?.id === "poster"}>
          <header>
            <p className="kp-clinic">{name}</p>
            <h2 lang="ko">외국어로 접수하려면 이 QR을 찍으세요</h2>
            <p className="kp-en" lang="en">
              {line("en-US", "kit.qr")}
            </p>
          </header>
          <div className="kp-qr">{qr ? <img src={qr} alt="" /> : <span>QR</span>}</div>
          <ul className="kp-grid">
            {order
              .filter((l) => l !== "en-US")
              .map((l) => (
                <li key={l} lang={l} dir={rtl(l) ? "rtl" : "ltr"}>
                  <b>{nativeName(l)}</b> {line(l, "kit.qr")}
                </li>
              ))}
          </ul>
        </article>
      )}

      {pick.includes("levels") && (
        <article className="kit-page levels" data-preview={shown?.id === "levels"}>
          <header>
            <p className="kp-clinic">{name}</p>
            <h2 lang="ko">이 의원에서 받을 수 있는 도움</h2>
            <p className="kp-en" lang="en">
              How we can help you
            </p>
          </header>
          <div className="kp-levels">
            <section className={"kp-level" + (spokenLanguages.length ? "" : " off")}>
              <MessagesSquare aria-hidden />
              <div>
                <strong lang="ko">{KO["kit.speak"]}</strong>
                <span lang="en">{line("en-US", "kit.speak")}</span>
                <em>{spokenLanguages.length ? spokenLanguages.map(nativeName).join(" · ") : "—"}</em>
              </div>
            </section>
            <section className="kp-level">
              <Monitor aria-hidden />
              <div>
                <strong lang="ko">{KO["kit.screen"]}</strong>
                <span lang="en">{line("en-US", "kit.screen")}</span>
              </div>
              {qr && <img className="kp-mini-qr" src={qr} alt="" />}
            </section>
            <section className={"kp-level" + (clinic.phoneInterp ? "" : " off")}>
              <Phone aria-hidden />
              <div>
                <strong lang="ko">{KO["kit.phone"]}</strong>
                <span lang="en">{line("en-US", "kit.phone")}</span>
                <em>1588-5644</em>
              </div>
            </section>
          </div>
          <table className="kp-table">
            <tbody>
              {order
                .filter((l) => l !== "en-US")
                .map((l) => (
                  <tr key={l} lang={l} dir={rtl(l) ? "rtl" : "ltr"}>
                    <th>{nativeName(l)}</th>
                    <td>{line(l, "kit.screen")}</td>
                    <td>{clinic.phoneInterp ? line(l, "kit.phone") : ""}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          <p className="kp-foot" lang="ko">
            {KO["kit.point"]} · <span lang="en">{line("en-US", "kit.point")}</span>
          </p>
        </article>
      )}

      {pick.includes("door") && (
        <article className="kit-page door" data-preview={shown?.id === "door"}>
          {[0, 1].map((n) => (
            <section className="kp-door" key={n}>
              <p className="kp-door-title" lang="en">
                Help in your language
              </p>
              <p className="kp-door-ko" lang="ko">
                외국어 응대 · 16개 언어 접수 질문지
              </p>
              <div className="kp-door-icons">
                <span className={spokenLanguages.length ? "" : "off"}>
                  <MessagesSquare aria-hidden />
                  {spokenLanguages.length ? spokenLanguages.map(nativeName).join(" · ") : "Staff"}
                </span>
                <span>
                  <Monitor aria-hidden /> On screen · QR
                </span>
                <span className={clinic.phoneInterp ? "" : "off"}>
                  <Phone aria-hidden /> Phone interpreter
                </span>
              </div>
              <p className="kp-door-name">{clinic.nameEn || clinic.name}</p>
            </section>
          ))}
        </article>
      )}

      {pick.includes("signs") && (
        <article className="kit-page signs" data-preview={shown?.id === "signs"}>
          {SIGNS.map((k) => (
            <section className="kp-sign" key={k}>
              <strong lang="ko">{KO[k]}</strong>
              <span lang="en">{line("en-US", k)}</span>
              <ul>
                {order
                  .filter((l) => l !== "en-US")
                  .slice(0, 6)
                  .map((l) => (
                    <li key={l} lang={l} dir={rtl(l) ? "rtl" : "ltr"}>
                      {line(l, k)}
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </article>
      )}

      {pick.includes("phone") && (
        <article className="kit-page phone" data-preview={shown?.id === "phone"}>
          <header>
            <p className="kp-clinic">직원용 · 접수대에 붙여 두세요</p>
            <h2 lang="ko">말이 막히면 전화 통역</h2>
            <p className="kp-big">bbb 코리아 1588-5644</p>
            <p>통역료 없이 통화료만 듭니다. 20개 언어, 24시간.</p>
          </header>
          <ol className="kp-steps" lang="ko">
            <li>환자에게 화면이나 이 카드 아래 줄을 보여 주고, 어느 언어로 통역할지 환자가 고르게 합니다. 국적으로 짐작하지 않습니다.</li>
            <li>1588-5644에 걸어 안내에 따라 그 언어를 고릅니다. 처음에는 고르는 데 시간이 걸리니 미리 한 번 걸어 보세요.</li>
            <li>통역 봉사자와 연결되면 스피커폰으로 바꾸거나, 휴대폰을 환자와 번갈아 건넵니다.</li>
            <li>
              <b>우즈베크어·카자흐어·키르기스어는 없습니다.</b> NARU 접수 질문지(화면 문답)를 쓰고, 러시아어 통역을
              원하는지는 환자에게 화면으로 물어봅니다.
            </li>
            <li>체류·비자·서류 문의는 1345(법무부 외국인종합안내센터), 응급은 119(외국어 통역 연결)로.</li>
          </ol>
          <ul className="kp-grid kp-phone-lines">
            {order.map((l) => (
              <li key={l} lang={l} dir={rtl(l) ? "rtl" : "ltr"}>
                <b>{nativeName(l)}</b> {line(l, "phone.free")} · <bdi dir="ltr">1588-5644</bdi>
              </li>
            ))}
          </ul>
        </article>
      )}
      </div>
    </div>
  );
}
