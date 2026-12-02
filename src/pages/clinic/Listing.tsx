// 구글·네이버 다국어 등록(세 쪽 합본 11번). 의원이 자기 채널에 자기 정보를 올리는 일이라 추천·유도가 아니면서
// ‘환자가 찾아온다’에 닿는다. 직접 하거나 NARU 운영자에게 맡길 수 있고, 맡길 때도 계정은 의원 것이다.
// 소개문에는 할인·최고·이벤트 같은 유인 문구를 넣지 않는다(내지 않기로 한 것). 메뉴 이름은 서비스가 바꿀 수 있다.
// 맡길 때는 입력한 정보를 NARU로 보낸다(2026-12-01, supabase/clinic_v2.sql의 listing_requests). 운영자가 대시보드에서
// 보고 의원에 연락해 관리자 초대를 받은 뒤 올린다. 예전에는 대행 신청서를 인쇄해 건네는 방식이었다.
import { useState } from "react";
import { Check, Copy, Printer, Send } from "lucide-react";
import { LOCALES, koreanName, nativeName, type Locale } from "../../i18n/locales";
import { KO, format, type MessageKey } from "../../i18n";
import { saveClinic, useClinic } from "../../clinic/profile";
import { PATIENT_LOCALES, textIn, useDicts } from "../../clinic/lang";
import { ChipBox, Steps } from "../../clinic/Steps";
import { refreshAccount, useAccount } from "../../clinic/account";

const rtl = (l: Locale) => LOCALES.find((x) => x.code === l)?.rtl ?? false;

export function ClinicListing() {
  const c = useClinic();
  const [langs, setLangs] = useState<Locale[]>(() => [
    ...new Set<Locale>(["en-US", ...c.speaks, "ru-RU", "zh-CN", "vi-VN"]),
  ]);
  const [copied, setCopied] = useState("");
  const [where, setWhere] = useState({ google: true, naver: true });
  const [sent, setSent] = useState("");
  const [sendError, setSendError] = useState("");
  const { server, clinic: row } = useAccount();
  const dicts = useDicts(PATIENT_LOCALES);
  const spoken = c.speaks.map(nativeName).join(", ");
  const keys: MessageKey[] = [
    ...(c.speaks.length ? (["listing.speaks"] as MessageKey[]) : []),
    "listing.qr",
    ...(c.phoneInterp ? (["listing.phone"] as MessageKey[]) : []),
    "listing.bring",
  ];
  // 한국어 소개문에는 언어 이름도 한국어로(영어, 러시아어), 다른 언어 소개문에는 그 언어로 쓴 이름을 둔다.
  const ko = keys.map((k) => format(KO[k], { langs: c.speaks.map(koreanName).join(", ") })).join(" ");
  const textFor = (l: Locale) => keys.map((k) => textIn(dicts[l], l, k, { langs: spoken })).join(" ");
  const copy = (id: string, text: string) =>
    navigator.clipboard?.writeText(text).then(
      () => setCopied(id),
      () => undefined,
    );
  const sendToNaru = async () => {
    if (!server) return;
    setSendError("");
    try {
      const at = await server.sendListing({
        name: c.name,
        nameEn: c.nameEn,
        address: c.address,
        addressEn: c.addressEn,
        phone: c.phone,
        hours: c.hours,
        speaks: c.speaks,
        langs,
        google: where.google,
        naver: where.naver,
        intro: ko,
      });
      setSent(at);
      void refreshAccount();
    } catch (e) {
      setSendError(/too many/.test(String((e as Error).message)) ? "오늘은 더 보낼 수 없습니다. 내일 다시 보내거나 NARU에 연락하세요." : "보내지 못했습니다. 인터넷을 확인하고 다시 눌러 주세요.");
    }
  };
  const last = sent || row?.listingAt || "";
  const field = (label: string, key: "name" | "nameEn" | "address" | "addressEn" | "phone" | "hours") => (
    <label className="field">
      <span>{label}</span>
      <input value={c[key]} onChange={(e) => saveClinic({ [key]: e.target.value })} />
    </label>
  );

  return (
    <div className="clinic">
      <div className="no-print">
        <Steps
          doneLabel="다 봤어요"
          onDone={() => (location.hash = "#/clinic/settings")}
          steps={[
            {
              title: "지도에 올릴 우리 의원 정보",
              lead: "NARU 이용자는 네이버 지도와 구글 지도에서 기관을 열 수 있습니다. 두 곳의 이름·주소·진료 시간을 맞춰 주세요.",
              body: (
                <div className="fields">
                  {field("의원 이름(간판 그대로)", "name")}
                  {field("영문 이름", "nameEn")}
                  {field("주소", "address")}
                  {field("영문 주소", "addressEn")}
                  {field("전화", "phone")}
                  {field("진료 시간", "hours")}
                </div>
              ),
            },
            {
              title: "다국어 소개문",
              lead: "설명 칸에 붙여 넣을 문장입니다. 사실만 적었고 유인 문구는 없습니다. 고친다면 할인·최고·이벤트 같은 말은 넣지 마세요.",
              body: (
                <>
                  <div className="chips" role="group" aria-label="넣을 언어">
                    {PATIENT_LOCALES.map((l) => {
                      const on = langs.includes(l);
                      return (
                        <button
                          key={l}
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          className={"chip" + (on ? " on" : "")}
                          onClick={() => setLangs(on ? langs.filter((x) => x !== l) : [...langs, l])}
                        >
                          <ChipBox />
                          {koreanName(l)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="listing-texts">
                    <div className="listing-text">
                      <p>
                        <b>한국어</b>
                      </p>
                      <p lang="ko">{ko}</p>
                      <button type="button" onClick={() => copy("ko", ko)}>
                        {copied === "ko" ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} 복사
                      </button>
                    </div>
                    {langs.map((l) => (
                      <div className="listing-text" key={l}>
                        <p>
                          <b>{koreanName(l)}</b> {nativeName(l)}
                        </p>
                        <p lang={l} dir={rtl(l) ? "rtl" : "ltr"}>
                          {textFor(l)}
                        </p>
                        <button type="button" onClick={() => copy(l, textFor(l))}>
                          {copied === l ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} 복사
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => copy("all", [ko, ...langs.map(textFor)].join("\n\n"))}
                  >
                    {copied === "all" ? "모두 복사했습니다" : "모든 언어 한 번에 복사"}
                  </button>
                  <p className="muted small">외국어 문장은 LLM 번역 초안입니다(검수 전).</p>
                </>
              ),
            },
            {
              title: "구글 지도에 올리기",
              lead: "구글 비즈니스 프로필(무료). 메뉴 이름은 구글이 바꿀 수 있습니다.",
              body: (
                <>
                  <ol className="steps-points numbered">
                    <li>구글 비즈니스 프로필에서 우리 의원을 찾아 관리 권한(소유권)을 확인합니다. 처음이면 확인 절차가 있습니다.</li>
                    <li>프로필 수정의 ‘설명’ 칸에 영문 소개문을, 필요하면 다른 언어 소개문을 이어 붙입니다.</li>
                    <li>이름은 간판에 쓰인 그대로 둡니다. 이름 칸에 ‘외국어 가능’ 같은 말을 덧붙이지 않습니다.</li>
                    <li>진료 시간·점심시간·휴진일과 입구 사진을 맞춰 둡니다.</li>
                    <li>후기에 답할 때 환자의 진료 내용이나 이름을 쓰지 않습니다.</li>
                  </ol>
                  <a className="button" href="https://www.google.com/business/" target="_blank" rel="noreferrer">구글 비즈니스 프로필 열기</a>
                </>
              ),
            },
            {
              title: "네이버 지도에 올리기",
              lead: "네이버 스마트플레이스(무료). 메뉴 이름은 네이버가 바꿀 수 있습니다.",
              body: (
                <>
                  <ol className="steps-points numbered">
                    <li>스마트플레이스에서 우리 의원 업체 정보를 엽니다.</li>
                    <li>상세 설명에 한국어 소개문과 영문 소개문을 함께 넣습니다.</li>
                    <li>영문 상호를 적는 칸이 있으면 영문 이름을 넣습니다.</li>
                    <li>진료 시간과 휴진일을 구글과 똑같이 맞춥니다.</li>
                  </ol>
                  <a className="button" href="https://smartplace.naver.com/" target="_blank" rel="noreferrer">네이버 스마트플레이스 열기</a>
                </>
              ),
            },
            {
              title: "직접 하기 어렵다면 NARU에 맡기세요",
              lead: "앞에서 적은 의원 정보와 소개문을 NARU로 보냅니다. NARU 운영자가 확인하고 의원 전화로 연락드린 뒤, 의원 계정에 관리자로 초대받아 올립니다. 비밀번호는 받지 않고, 의원은 언제든 권한을 거둘 수 있습니다. 올리기 전에 의원이 내용을 확인합니다.",
              body: (
                <>
                  <div className="chips" role="group" aria-label="올릴 곳">
                    {(
                      [
                        ["google", "구글 비즈니스 프로필"],
                        ["naver", "네이버 스마트플레이스"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        role="checkbox"
                        aria-checked={where[id]}
                        className={"chip" + (where[id] ? " on" : "")}
                        onClick={() => setWhere((w) => ({ ...w, [id]: !w[id] }))}
                      >
                        <ChipBox />
                        {label}
                      </button>
                    ))}
                  </div>
                  <ul className="steps-points">
                    <li>
                      <Check size={18} aria-hidden />
                      <span>계정은 의원의 것입니다. 운영자는 관리자로 추가될 뿐입니다.</span>
                    </li>
                    <li>
                      <Check size={18} aria-hidden />
                      <span>할인·이벤트·‘최고’ 같은 유인 문구는 넣지 않습니다.</span>
                    </li>
                    <li>
                      <Check size={18} aria-hidden />
                      <span>대행 비용은 환자 수나 방문 건수와 연동되지 않습니다.</span>
                    </li>
                  </ul>
                  <div className="row">
                    <button type="button" className="primary" disabled={!c.name.trim() || !c.phone.trim() || (!where.google && !where.naver)} onClick={sendToNaru}>
                      <Send size={18} aria-hidden /> NARU에 맡기기
                    </button>
                    <button type="button" onClick={() => window.print()}>
                      <Printer size={18} aria-hidden /> 신청서 인쇄
                    </button>
                  </div>
                  {(!c.name.trim() || !c.phone.trim()) && <p className="muted small">첫 화면에 의원 이름과 전화를 적어야 보낼 수 있습니다.</p>}
                  {last && (
                    <p className="account-note" role="status">
                      {new Date(last).toLocaleString("ko-KR")}에 NARU에 보냈습니다. 운영자가 확인하고 연락드립니다.
                    </p>
                  )}
                  {sendError && (
                    <p className="send-error" role="alert">
                      {sendError}
                    </p>
                  )}
                </>
              ),
            },
          ]}
        />
      </div>

      <article className="print-only listing-form">
        <h1>지도·검색 다국어 등록 대행 신청서</h1>
        <table>
          <tbody>
            <tr>
              <th>의원 이름</th>
              <td>
                {c.name} {c.nameEn && `(${c.nameEn})`}
              </td>
            </tr>
            <tr>
              <th>주소</th>
              <td>
                {c.address} {c.addressEn && `/ ${c.addressEn}`}
              </td>
            </tr>
            <tr>
              <th>전화 · 진료 시간</th>
              <td>
                {c.phone} · {c.hours}
              </td>
            </tr>
            <tr>
              <th>소개문 언어</th>
              <td>한국어, {langs.map(koreanName).join(", ")}</td>
            </tr>
            <tr>
              <th>대상</th>
              <td>
                {where.google ? "☑" : "☐"} 구글 비즈니스 프로필 &nbsp; {where.naver ? "☑" : "☐"} 네이버 스마트플레이스
              </td>
            </tr>
          </tbody>
        </table>
        <ol>
          <li>계정은 의원의 것입니다. 운영자는 관리자로 추가될 뿐 비밀번호를 받지 않으며, 의원은 언제든 권한을 거둘 수 있습니다.</li>
          <li>게시 전에 의원이 소개문을 확인합니다. 할인·이벤트·‘최고’ 같은 유인 문구는 넣지 않습니다.</li>
          <li>대행 비용은 환자 수나 방문 건수와 연동되지 않습니다.</li>
        </ol>
        <p>신청일 ____년 __월 __일 &nbsp;&nbsp; 의원 확인 ______________ (서명)</p>
      </article>
    </div>
  );
}
