// 새 직원 10분 교육과 접수대 요약표(세 쪽 합본 9번). 아는 직원 한 명이 그만두면 도구가 죽는다.
// 상황 문제를 하나씩 풀고, 끝나면 이 기기에 교육 기록(이름은 이니셜이어도 된다)을 남긴다. 월간 리포트가 그 날짜를 쓴다.
import { useState } from "react";
import { CircleCheck, CircleX, Printer } from "lucide-react";
import { href } from "../../app/router";
import { saveClinic, today, useClinic } from "../../clinic/profile";
import { Choice, Steps, type Step } from "../../clinic/Steps";

type Quiz = { title: string; lead: string; options: string[]; right: number; why: string };

const QUIZ: Quiz[] = [
  {
    title: "외국인등록증 없이 여권만 가져온 어학연수생이 왔습니다",
    lead: "입국한 지 두 달 됐다고 합니다.",
    options: [
      "등록증이 생기면 다시 오라고 돌려보낸다",
      "여권으로 접수하고 보험 자격을 확인한다. 자격이 없으면 진료 전에 금액을 알린다",
      "한국어를 하는 보호자를 데려오라고 한다",
    ],
    right: 1,
    why: "어학연수생은 입국 6개월 뒤에야 건강보험에 가입됩니다. 진료는 할 수 있고, 보험이 안 되면 비급여 사전 고지 도구로 금액을 먼저 보여 줍니다.",
  },
  {
    title: "자격 조회를 했더니 ‘급여 제한’이 나왔습니다",
    lead: "환자는 보험료를 냈는지 잘 모르겠다고 합니다.",
    options: [
      "그대로 보험을 적용해 접수한다",
      "진료 전에 전액 본인 부담이 될 수 있다고 알리고 동의를 받는다. 자세한 것은 공단(1577-1000)에 묻도록 안내한다",
      "진료를 거절한다",
    ],
    right: 1,
    why: "체납하면 다음 달부터 급여가 제한됩니다. 금액을 먼저 알리면 수납 다툼이 생기지 않습니다.",
  },
  {
    title: "우즈베키스탄에서 온 환자가 한국어도 영어도 못 합니다",
    lead: "bbb 전화 통역에는 우즈베크어가 없습니다.",
    options: [
      "우즈베키스탄 사람이니 러시아어 통역을 바로 연결한다",
      "접수 QR 질문지로 우즈베크어로 묻고, 러시아어 통역을 원하는지는 화면으로 환자에게 묻는다",
      "번역 앱에 한국어로 길게 말한다",
    ],
    right: 1,
    why: "국적으로 언어를 짐작하지 않습니다. 질문지는 우즈베크어로 읽히고, 직원은 답을 한국어로 봅니다.",
  },
  {
    title: "질문지 직원 화면 맨 위에 빨간 ‘먼저 확인하세요’ 상자가 떴습니다",
    lead: "숨쉬기 힘들다는 질문에 ‘예’라고 답했습니다.",
    options: ["접수 순서대로 기다리게 한다", "바로 의료진에게 알린다", "환자에게 정말인지 다시 묻는다"],
    right: 1,
    why: "NARU는 점수를 매기거나 진단하지 않습니다. 응급 신호일 수 있는 답을 맨 위에 올려 보여 줄 뿐이고, 판단은 의료진이 합니다.",
  },
  {
    title: "이름을 세 번 불렀는데 대답이 없습니다",
    lead: "낯선 이름이라 본인도 자기 이름인 줄 모를 수 있습니다.",
    options: [
      "더 크게 부른다",
      "접수할 때 번호를 주고, 대기 호출 화면으로 그 번호를 환자 언어로 띄운다",
      "대기실을 돌아다니며 찾는다",
    ],
    right: 1,
    why: "번호는 어느 언어로든 알아듣습니다. 대기 호출 화면은 번호와 문장을 환자 언어로 띄우고 읽어 줍니다.",
  },
  {
    title: "수납을 마친 유학생이 ‘보험 청구할 서류’를 달라고 합니다",
    lead: "학교 단체보험으로 청구한다고 합니다.",
    options: [
      "영수증만 준다",
      "진료비 영수증과 진료비 세부내역서를 준다. 영문이 필요하면 영문 진료확인서를 안내한다",
      "보험사에 직접 물어보라고 한다",
    ],
    right: 1,
    why: "청구에는 보통 영수증과 세부내역서가 함께 필요합니다. 영문 서류는 제증명 작성 보조 도구로 만듭니다.",
  },
];

export function ClinicTraining() {
  const clinic = useClinic();
  const [picked, setPicked] = useState<(number | null)[]>(() => QUIZ.map(() => null));
  const [name, setName] = useState("");
  const [saved, setSaved] = useState(false);
  const score = picked.filter((p, i) => p === QUIZ[i].right).length;

  const quizStep = (q: Quiz, i: number): Step => {
    const p = picked[i];
    return {
      title: q.title,
      lead: q.lead,
      canNext: p !== null,
      body: (
        <>
          <div className="options" role="radiogroup">
            {q.options.map((o, j) => (
              <Choice
                key={j}
                on={p === j}
                onClick={() => setPicked((prev) => prev.map((x, k) => (k === i ? j : x)))}
                title={o}
                icon={p === j ? j === q.right ? <CircleCheck /> : <CircleX /> : undefined}
              />
            ))}
          </div>
          {p !== null && (
            <p className={"quiz-why " + (p === q.right ? "ok" : "no")} aria-live="polite">
              <strong>{p === q.right ? "맞습니다." : "다시 생각해 보세요."}</strong> {q.why}
            </p>
          )}
        </>
      ),
    };
  };

  return (
    <div className="clinic">
      <div className="no-print">
        <Steps
          doneLabel="처음 화면으로"
          onDone={() => (location.hash = href("clinic"))}
          steps={[
            {
              title: "외국어 환자, 이 세 가지만 기억하세요",
              lead: "10분이면 끝납니다. 상황 문제 여섯 개를 풀고, 접수대에 붙일 요약표를 인쇄합니다.",
              next: "시작",
              body: (
                <ol className="steps-points numbered">
                  <li>
                    <strong>접수 QR 질문지</strong>를 보여 줍니다. 환자는 자기 언어로 답하고, 직원은 한국어로 봅니다.
                  </li>
                  <li>
                    <strong>막히면 화면으로</strong> 묻고 답합니다. 그래도 안 되면 전화 통역 1588-5644.
                  </li>
                  <li>
                    <strong>돈과 서류는 먼저</strong> 보여 줍니다. 비급여 금액, 영수증과 세부내역서.
                  </li>
                </ol>
              ),
            },
            ...QUIZ.map(quizStep),
            {
              title: `${QUIZ.length}문제 중 ${score}개를 맞혔습니다`,
              lead: "교육한 날을 이 기기에 남겨 두면 월간 리포트에 나옵니다. 이름 대신 이니셜을 적어도 됩니다.",
              body: (
                <>
                  <label className="field">
                    <span>교육받은 직원</span>
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 접수 김OO" />
                  </label>
                  <div className="row">
                    <button
                      type="button"
                      className="primary"
                      disabled={saved}
                      onClick={() => {
                        saveClinic({ trained: [...clinic.trained, { name: name.trim() || "이름 없음", at: today() }] });
                        setSaved(true);
                      }}
                    >
                      {saved ? "기록했습니다" : "교육 기록 남기기"}
                    </button>
                    <button type="button" onClick={() => window.print()}>
                      <Printer size={18} aria-hidden /> 접수대 요약표 인쇄
                    </button>
                  </div>
                  {clinic.trained.length > 0 && (
                    <p className="muted small">
                      지금까지 교육: {clinic.trained.map((t) => `${t.name}(${t.at})`).join(", ")}
                    </p>
                  )}
                </>
              ),
            },
          ]}
        />
      </div>
      <CheatSheet name={clinic.name} />
    </div>
  );
}

/** 접수대에 붙이는 한 장. 화면에는 보이지 않고 인쇄할 때만 나온다. */
function CheatSheet({ name }: { name: string }) {
  return (
    <article className="print-only cheat">
      <h2>{name ? name + " · " : ""}외국어 환자 응대 요약</h2>
      <table>
        <tbody>
          <tr>
            <th>접수</th>
            <td>접수 QR 질문지를 보여 준다. 환자가 언어를 고르게 하고, 국적으로 짐작하지 않는다. 등록증이 없으면 여권으로.</td>
          </tr>
          <tr>
            <th>보험</th>
            <td>
              유학생은 건강보험 당연가입. 어학연수생은 입국 6개월 뒤부터. 급여 제한이면 진료 전에 금액을 알리고 공단
              1577-1000 안내.
            </td>
          </tr>
          <tr>
            <th>말이 막히면</th>
            <td>화면으로 묻고 답한다. 그다음 전화 통역 1588-5644(우즈베크어·카자흐어·키르기스어는 없음).</td>
          </tr>
          <tr>
            <th>빨간 상자</th>
            <td>직원 화면 맨 위 ‘먼저 확인하세요’는 바로 의료진에게. 응급이면 119(외국어 통역 연결).</td>
          </tr>
          <tr>
            <th>이름 대신 번호</th>
            <td>접수 번호를 주고 대기 호출 화면으로 환자 언어로 부른다.</td>
          </tr>
          <tr>
            <th>돈</th>
            <td>비급여는 진료 전에 환자 언어로 금액을 보여 주고 서명을 받는다(동의서 도구).</td>
          </tr>
          <tr>
            <th>서류</th>
            <td>영수증과 진료비 세부내역서는 묻기 전에. 영문 진단서·진료확인서는 제증명 도구로.</td>
          </tr>
          <tr>
            <th>귀가</th>
            <td>복약 안내를 환자 휴대폰으로 넘긴다. 약국은 지정하지 않는다(어느 약국이든).</td>
          </tr>
          <tr>
            <th>체류·서류</th>
            <td>1345(법무부 외국인종합안내센터)로 넘긴다.</td>
          </tr>
        </tbody>
      </table>
    </article>
  );
}
