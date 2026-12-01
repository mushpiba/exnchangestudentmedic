// 귀가·복약 안내를 환자 휴대폰으로 넘기는 의원 화면. 고른 안내와 다음 진료일이 주소에 들어가고,
// 화면에 뜬 QR을 환자가 찍는다(인쇄하지 않는다). 환자 화면에는 어느 약국에서든 보여 줄 약국 카드가 함께 나온다.
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import QRCode from "qrcode";
import { KO, type MessageKey } from "../../i18n";
import { href } from "../../app/router";
import { deskIndex, encodeSheet } from "../../content/desk";
import { appBase } from "../../clinic/profile";
import { Steps } from "../../clinic/Steps";

export const LINES: { title: string; keys: MessageKey[] }[] = [
  {
    title: "약 먹는 법",
    keys: [
      "staff.s.afterMeal",
      "staff.s.beforeSleep",
      "staff.s.asNeeded",
      "staff.s.finishAll",
      "staff.s.drowsy",
      "staff.s.noAlcohol",
      "staff.s.external",
    ],
  },
  {
    title: "가기 전에",
    keys: ["staff.s.prescription", "staff.s.receipt", "staff.s.results", "staff.s.vaccineWait"],
  },
  { title: "다시 올 때", keys: ["staff.s.revisit", "staff.s.comeBackIf"] },
];

export function ClinicHomeCare() {
  const [picked, setPicked] = useState<MessageKey[]>(["staff.s.prescription", "staff.s.comeBackIf"]);
  const [next, setNext] = useState("");
  const [qr, setQr] = useState("");
  const code = encodeSheet(picked.map(deskIndex));
  const path = next ? href("r", code, next) : href("r", code);
  const url = appBase() + path;

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(url, { width: 520, margin: 1, errorCorrectionLevel: "M" }).then((src) => alive && setQr(src));
    return () => {
      alive = false;
    };
  }, [url]);

  const toggle = (k: MessageKey) => setPicked(picked.includes(k) ? picked.filter((x) => x !== k) : [...picked, k]);

  return (
    <div className="clinic">
      <Steps
        doneLabel="처음 화면으로"
        onDone={() => (location.hash = href("clinic"))}
        steps={[
          {
            title: "집에 가서 기억할 것을 고르세요",
            lead: "미리 번역해 둔 문장만 고릅니다. 약 이름과 용량처럼 사람마다 다른 것은 처방전과 약국에서 받습니다.",
            canNext: picked.length > 0,
            body: (
              <>
                {LINES.map((g) => (
                  <section key={g.title} className="pick-group">
                    <h2>{g.title}</h2>
                    <div className="clinic-picks">
                      {g.keys.map((k) => (
                        <label key={k} className={"clinic-pick" + (picked.includes(k) ? " on" : "")}>
                          <input type="checkbox" checked={picked.includes(k)} onChange={() => toggle(k)} />
                          <span className="clinic-pick-text">
                            <span className="pick-label">{KO[k]}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </section>
                ))}
              </>
            ),
          },
          {
            title: "다음 진료일이 있나요?",
            lead: "없으면 비워 두세요. 날짜만 들어가고 환자 정보는 들어가지 않습니다.",
            next: next ? "다음" : "없어요 · 다음",
            body: (
              <label className="field inline">
                <span>다음 진료일</span>
                <input type="date" value={next} onChange={(e) => setNext(e.target.value)} />
              </label>
            ),
          },
          {
            title: "환자에게 이 QR을 찍게 하세요",
            lead: "환자 휴대폰에 자기 언어로 안내가 뜨고, 아래에 어느 약국에서든 보여 줄 한국어 카드가 함께 나옵니다. 특정 약국을 안내하지 않습니다(약사법 제24조).",
            body: (
              <div className="handover">
                {qr && <img className="clinic-qr" src={qr} alt="귀가 안내 QR" width={260} height={260} />}
                <a className="button" href={path} target="_blank" rel="noreferrer">
                  <ExternalLink size={18} aria-hidden /> 이 기기에서 열어 보기
                </a>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
}
