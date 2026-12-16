// #/privacy: 개인정보 처리방침(초안). 환자가 의원 QR의 등록 동의 화면과 '내 정보'의 기록 저장 동의 화면에서 연다.
// 한국어가 기준 문구이고, 다른 언어로 보는 사람에게는 영어 번역을 함께 보인다.
// 운영자 임시 주소 교체와 최종 검토는 NARU 확인 체크리스트에서 관리한다.
import { useI18n } from "../i18n";
import { KEEP_DAYS } from "../clinic/server";
import { SheetTop } from "./Sheet";

const KO: [string, string[]][] = [
  ["이 방침이 다루는 것", ["환자가 의원의 NARU 접수 QR을 찍고 동의해 그 의원에 등록한 정보와, 그 뒤 의원과 환자가 NARU로 주고받는 것을 다룹니다. '등록하지 않고 쓰기'로 화면만 보여 주면 의원으로 접수 기록이 전송되지 않습니다."]],
  ["누가 처리하나", ["환자 정보의 처리자는 환자가 정보를 보낸 의원입니다. NARU는 그 의원의 위탁을 받아 정보를 보관하고 전달합니다.", "NARU는 서버로 Supabase(데이터 저장 위치: 대한민국 서울 리전)를 씁니다."]],
  ["무엇을 모으나", ["개인정보: 이름, 쓰는 언어", "민감정보: 의원의 기본 질문지와 의원이 보낸 질문·양식에 대한 답(건강 상태 포함), 환자가 보낸 약 사진과 약 이름", "그 밖에: 의원이 보낸 진료비 확인서에 한 서명, 보낸 시각과 읽은 시각"]],
  ["왜 쓰나", ["접수와 진료 안내, 의원이 환자 휴대폰으로 호출·질문·서류를 보내기 위해서만 씁니다.", "광고, 다른 의원 소개, 통계 판매에 쓰지 않습니다. NARU는 의원별 환자 수를 리포트·영업·홍보에 쓰지 않습니다."]],
  ["얼마나 두나", [`보낸 날부터 ${KEEP_DAYS}일이 지나면 자동으로 지웁니다.`, "환자는 그 전에도 자기 휴대폰의 '내 기록 지우기'로 언제든 지울 수 있고, 의원 목록에서도 바로 사라집니다.", "의원이 진료기록으로 남겨야 하는 서류는 의원이 자기 차트에 옮겨 보관합니다."]],
  ["누가 볼 수 있나", ["환자가 보낸 그 의원의 계정만 봅니다. 다른 의원과 NARU 이용자는 볼 수 없습니다.", "환자 휴대폰에는 방문 번호와 비밀 토큰만 남고, 서버에는 토큰의 해시만 남습니다. 의원 쪽에서 기록을 열고 보내고 지운 기록(접속기록)은 2년 동안 둡니다."]],
  ["동의하지 않을 권리", ["동의하지 않아도 진료를 받을 수 있습니다. 그때는 '등록하지 않고 쓰기'를 누르고, 답한 화면을 '보여주기'로 직원에게 보여 주면 됩니다.", "14세 미만은 보호자가 읽고 동의해야 합니다."]],
  ["학생 '내 정보'(로그인해 저장하는 경우)", ["로그인한 학생이 따로 동의하고 '저장'을 누른 것만 그 학생 계정에 남습니다: 이메일, 저장한 증상 카드, 기본 건강 정보(알레르기·과거력·먹는 약)와 비상 연락처, 즐겨찾는 병원·약국, 직접 등록한 보험 종류와 선택 입력한 보험사·보험명. 이 기록의 처리자는 NARU입니다.", "본인의 기록 확인과 병원·약국에서의 의사소통에 씁니다. 등록한 보험 정보는 본인 화면의 증상카드와 의료 안내에 반영합니다. 광고, 통계 판매에 쓰지 않고 의원이나 학교에 주지 않습니다. 로그인한 본인만 볼 수 있습니다.", "본인이 지울 때까지 둡니다. '모든 기록 지우기'를 누르면 바로 지워지고, 동의도 거둔 것으로 봅니다.", "동의하지 않아도 NARU의 다른 기능은 모두 쓸 수 있습니다. 로그인 여부와 관계없이 마지막 증상 카드와 작성 중인 답변은 이 브라우저에 남습니다. 마지막 변경 후 7일이 지나면 다음 실행 때 삭제됩니다. 카드 지우기는 기기 사본만 지웁니다. 계정에 따로 저장한 카드와 의원 접수 기록은 각각 삭제해야 합니다."]],
  ["문의", ["접수 기록은 접수한 병·의원에, 계정 기록은 아래 이메일로 문의해 주세요. 이메일에 증상이나 신분증은 첨부하지 마세요."]],
];

const EN: [string, string[]][] = [
  ["What this covers", ["Information a patient gives when they scan a clinic's NARU check-in QR code and agree to register with that clinic, and what the clinic and patient exchange through NARU afterwards. If you choose 'Use without registering' and only show the screen, no check-in record is sent to the clinic."]],
  ["Who handles it", ["The clinic you sent it to is responsible for your information. NARU stores and delivers it on that clinic's behalf.", "NARU uses Supabase as its server (data stored in the Seoul, Republic of Korea region)."]],
  ["What is collected", ["Personal information: your name and language", "Sensitive information: your answers to the clinic's basic questions and to the questions and forms it sends (including your health), and medicine photos and names you send", "Also: your signature on a fee notice the clinic sends, and when messages were sent and read"]],
  ["Why", ["Only for check-in and care instructions, and so the clinic can call you and send questions and documents to your phone.", "Not for advertising, referring you to other clinics, or selling statistics. NARU does not use a clinic's patient numbers in reports, sales or promotion."]],
  ["How long", [`Deleted automatically ${KEEP_DAYS} days after you send it.`, "You can delete it any time before that with 'delete my record' on your phone; it disappears from the clinic's list at once.", "Documents the clinic must keep as medical records are copied into the clinic's own chart."]],
  ["Who can see it", ["Only the account of the clinic you sent it to. Other clinics and NARU users cannot.", "Your phone keeps only a visit number and a secret token; the server keeps only a hash of the token. A log of when the clinic opened, sent or deleted records is kept for 2 years."]],
  ["Your right to refuse", ["You can be treated without agreeing. Tap 'Use without registering' and show your answers to staff with 'Show'.", "Children under 14 need a parent or guardian to read and agree."]],
  ["Student 'My info' (when you sign in and save)", ["Only what a signed-in student agrees to and saves is kept in their own account: email, insurance selections, saved symptom cards, basic health information (allergies, past illnesses, medicines) and an emergency contact, and favourite clinics and pharmacies. NARU is responsible for these records.", "Used only so you can see them again and show them to clinic or pharmacy staff. Never used for advertising or sold as statistics, and never given to clinics or your school. Only you can see them, when signed in.", "Kept until you delete them. 'Delete all my records' deletes them at once and withdraws your agreement.", "You can use everything else in NARU without agreeing. With or without sign-in, this browser keeps your last symptom card, including unfinished answers. It is removed the next time you open the app after 7 days without changes. Clearing the card removes the local copy only. Copies saved to your account and clinic records must be deleted separately."]],
  ["Contact", ["Ask the clinic about check-in records. For account records, use the email below. Do not email health details or identification."]],
];

export function Privacy() {
  const { locale, t } = useI18n();
  const ko = locale === "ko-KR";
  const sections = ko ? KO : EN;
  return (
    <div className="sheetpage privacy" lang={ko ? "ko" : "en"} dir="ltr">
      <SheetTop />
      <nav className="row"><button type="button" onClick={() => {
        if (location.hash.endsWith("?desk")) window.close();
        else if (history.length > 1) history.back();
        else location.hash = "/home";
      }}>{t("common.back")}</button>
        <a href="mailto:mushpiba@gmail.com">mushpiba@gmail.com</a></nav>
      <h1>{ko ? "개인정보 처리방침 (초안)" : "Privacy policy (draft)"}</h1>
      {!ko && <p className="muted">The Korean version is the authoritative text. This English translation is provided for convenience.</p>}
      {sections.map(([title, lines]) => (
        <section key={title}>
          <h2>{title}</h2>
          <ul>
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      ))}
      <a href="mailto:mushpiba@gmail.com">mushpiba@gmail.com</a>
      <p className="muted small">{ko ? "2026-12-16 판 · 변호사 검토 전" : "Version 2026-12-16 · not yet reviewed by a lawyer"}</p>
    </div>
  );
}
