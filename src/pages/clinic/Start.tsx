// 의원 첫 설정. 한 화면에 하나씩 묻고, 고른 것은 바로 이 기기에 저장한다(중간에 닫아도 이어서 한다).
import { go, href } from "../../app/router";
import { DEPTS, saveClinic, today, useClinic } from "../../clinic/profile";
import { ChipBox, Choice, Steps } from "../../clinic/Steps";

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
        exit={c.setupAt ? href("clinic", "settings") : null}
        doneLabel={c.setupAt ? "설정으로 돌아가기" : "질문지 만들기"}
        onDone={() => {
          saveClinic({ setupAt: c.setupAt || today() });
          go("clinic", c.setupAt ? "settings" : "sheet");
        }}
        steps={[
          {
            title: "의원 이름",
            lead: "인쇄물과 영문 서류에 표시됩니다.",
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
            title: "전화 통역 카드를 사용할까요?",
            lead: "접수대에 붙일 인쇄물에 bbb 코리아 전화 통역 카드를 포함합니다.",
            body: (
              <div className="options" role="radiogroup">
                <Choice
                  on={c.phoneInterp}
                  onClick={() => saveClinic({ phoneInterp: true })}
                  title="네, 접수대에 번호를 붙이겠습니다"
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
            lead: "다음으로 접수 질문지를 만들 수 있습니다.",
            body: (
              <dl className="summary">
                <dt>의원</dt>
                <dd>{[c.name, c.nameEn].filter(Boolean).join(" · ") || "아직 비어 있음"}</dd>
                <dt>진료</dt>
                <dd>{c.depts.join(", ") || "고르지 않음"}</dd>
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
