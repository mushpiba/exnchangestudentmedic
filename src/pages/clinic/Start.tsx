// 의원 첫 설정. 한 화면에 하나씩 묻고, 고른 것은 바로 이 기기에 저장한다(중간에 닫아도 이어서 한다).
import { MessagesSquare, Monitor, Phone } from "lucide-react";
import { go } from "../../app/router";
import { DEPTS, saveClinic, today, useClinic } from "../../clinic/profile";
import { ChipBox, Choice, Steps } from "../../clinic/Steps";
import { LangChips } from "../../clinic/LangPick";
import { nativeName } from "../../i18n/locales";

export function ClinicStart() {
  const c = useClinic();
  const field = (label: string, key: "name" | "nameEn" | "phone" | "address" | "addressEn" | "hours", hint?: string) => (
    <label className="field">
      <span>{label}</span>
      <input value={c[key]} onChange={(e) => saveClinic({ [key]: e.target.value })} />
      {hint && <small className="muted">{hint}</small>}
    </label>
  );

  return (
    <div className="clinic">
      <Steps
        exit={null}
        doneLabel="질문지 만들러 가기"
        onDone={() => {
          saveClinic({ setupAt: c.setupAt || today() });
          go("clinic", "sheet");
        }}
        steps={[
          {
            title: "외국어 환자를 받을 준비, 5분이면 됩니다",
            lead: "몇 가지만 고르면 접수 질문지·인쇄물·서류가 우리 의원에 맞춰집니다.",
            next: "시작하기",
            body: (
              <ul className="steps-points">
                <li>
                  <MessagesSquare aria-hidden />
                  <span>
                    환자는 <strong>자기 언어로</strong> 읽고 답합니다.
                  </span>
                </li>
                <li>
                  <Monitor aria-hidden />
                  <span>
                    직원은 늘 <strong>한국어로</strong> 봅니다. 외국어를 몰라도 됩니다.
                  </span>
                </li>
                <li>
                  <Phone aria-hidden />
                  <span>
                    말이 막히면 <strong>무료 전화 통역</strong>으로 넘깁니다.
                  </span>
                </li>
              </ul>
            ),
          },
          {
            title: "우리 의원 이름을 알려 주세요",
            lead: "인쇄물과 영문 서류 머리에 들어갑니다. 이 기기에만 저장됩니다.",
            body: (
              <div className="fields">
                {field("의원 이름", "name")}
                {field("영문 이름", "nameEn", "영문 진단서와 구글 지도에 씁니다. 예: Haneul Family Clinic")}
              </div>
            ),
          },
          {
            title: "연락처와 진료 시간",
            lead: "영문 서류와 지도 소개문에 들어갑니다. 비워 두고 나중에 채워도 됩니다.",
            body: (
              <div className="fields">
                {field("전화", "phone")}
                {field("주소", "address")}
                {field("영문 주소", "addressEn")}
                {field("진료 시간", "hours", "예: 평일 9:00–18:00, 토 9:00–13:00, 점심 13:00–14:00")}
              </div>
            ),
          },
          {
            title: "어떤 진료를 하나요?",
            lead: "여러 개 골라도 됩니다. 검진·예방접종 질문지를 먼저 보여 줄지 정할 때 씁니다.",
            body: (
              <div className="chips" role="group">
                {DEPTS.map((d) => {
                  const on = c.depts.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      className={"chip" + (on ? " on" : "")}
                      onClick={() => saveClinic({ depts: on ? c.depts.filter((x) => x !== d) : [...c.depts, d] })}
                    >
                      <ChipBox />
                      {d}
                    </button>
                  );
                })}
              </div>
            ),
          },
          {
            title: "직원이 말로 응대할 수 있는 언어가 있나요?",
            lead: "없어도 괜찮습니다. 화면 문답과 전화 통역으로 응대합니다. 고른 언어는 출입문 표식에 ‘이 언어로 말할 수 있어요’로 들어갑니다.",
            body: <LangChips value={c.speaks} onChange={(speaks) => saveClinic({ speaks })} />,
          },
          {
            title: "말이 막히면 전화 통역을 쓸까요?",
            lead: "bbb 코리아 1588-5644. 통역료 없이 통화료만, 24시간입니다. 러시아어는 되고 우즈베크어·카자흐어·키르기스어는 없습니다.",
            body: (
              <div className="options" role="radiogroup">
                <Choice
                  on={c.phoneInterp}
                  onClick={() => saveClinic({ phoneInterp: true })}
                  title="네, 접수대에 번호를 붙이겠습니다"
                  note="표식 키트에 전화 통역 카드가 들어갑니다."
                />
                <Choice
                  on={!c.phoneInterp}
                  onClick={() => saveClinic({ phoneInterp: false })}
                  title="아니요, 화면 문답만 쓰겠습니다"
                />
              </div>
            ),
          },
          {
            title: "준비됐습니다",
            lead: "다음은 접수 질문지입니다. 고른 질문이 QR 안에 들어가서, 인쇄만 하면 그대로 동작합니다.",
            body: (
              <dl className="summary">
                <dt>의원</dt>
                <dd>{[c.name, c.nameEn].filter(Boolean).join(" · ") || "아직 비어 있음"}</dd>
                <dt>진료</dt>
                <dd>{c.depts.join(", ") || "고르지 않음"}</dd>
                <dt>직원이 말하는 언어</dt>
                <dd>{c.speaks.length ? c.speaks.map(nativeName).join(", ") : "없음"}</dd>
                <dt>전화 통역</dt>
                <dd>{c.phoneInterp ? "씀 · 1588-5644" : "안 씀"}</dd>
              </dl>
            ),
          },
        ]}
      />
    </div>
  );
}
