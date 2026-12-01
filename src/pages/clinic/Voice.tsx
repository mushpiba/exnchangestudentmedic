// 검사·처치실 원터치 음성 보드(세 쪽 합본 8번). 장갑을 끼거나 기기를 잡고 있으면 타자도 전화도 못 한다.
// 미리 번역해 둔 짧은 지시를 한 번 눌러 환자 언어로 크게 띄우고 기기 음성으로 읽는다(결정 8 — 기계 번역 없음).
// 우즈베크어·카자흐어·키르기스어 같은 음성이 없는 기기가 많다. 없으면 글자만 크게 보여 준다.
// 나중에는 미리 녹음·합성한 음성 파일로 바꾼다(README 남은 일).
import { useState } from "react";
import { Volume2, X } from "lucide-react";
import { KO, type MessageKey } from "../../i18n";
import { koreanName, LOCALES, type Locale } from "../../i18n/locales";
import { useClinic } from "../../clinic/profile";
import { speak, textIn, useDicts, useVoices, voiceFor } from "../../clinic/lang";
import { LangGrid } from "../../clinic/LangPick";

export const ROOMS: { id: string; title: string; keys: MessageKey[] }[] = [
  {
    id: "exam",
    title: "진찰",
    keys: [
      "staff.s.openMouth",
      "staff.s.breathe",
      "staff.s.lieDown",
      "staff.s.lieSide",
      "staff.s.lieFront",
      "staff.s.sleeve",
      "staff.s.painScale",
      "staff.s.sayIfPain",
      "staff.s.dontMove",
    ],
  },
  {
    id: "blood",
    title: "채혈·주사",
    keys: [
      "staff.s.sleeve",
      "staff.s.makeFist",
      "staff.s.openHand",
      "staff.s.pressHere",
      "staff.s.injection",
      "staff.s.iv",
      "staff.s.sayIfPain",
      "staff.s.almostDone",
    ],
  },
  {
    id: "xray",
    title: "엑스레이",
    keys: ["staff.s.xray", "staff.s.gown", "staff.s.holdBreath", "staff.s.breatheNormal", "staff.s.dontMove", "staff.s.almostDone"],
  },
  {
    id: "care",
    title: "처치·물리치료",
    keys: ["staff.s.lieDown", "staff.s.lieSide", "staff.s.lieFront", "staff.s.sayIfPain", "staff.s.dontMove", "staff.s.almostDone"],
  },
  {
    id: "move",
    title: "이동·대기",
    keys: ["staff.s.followMe", "staff.s.sitWait", "staff.s.goRoom", "staff.s.vitals", "staff.s.results"],
  },
];

const rtl = (l: Locale) => LOCALES.find((x) => x.code === l)?.rtl ?? false;

export function ClinicVoice() {
  const clinic = useClinic();
  const [locale, setLocale] = useState<Locale | null>(clinic.speaks[0] ?? null);
  const [room, setRoom] = useState(ROOMS[0].id);
  const [open, setOpen] = useState<MessageKey | null>(null);
  const [picking, setPicking] = useState(!locale);
  const dicts = useDicts(locale ? [locale] : []);
  useVoices();
  const voice = locale ? voiceFor(locale) : null;

  const play = (k: MessageKey) => {
    if (!locale) return;
    setOpen(k);
    speak([{ locale, text: textIn(dicts[locale], locale, k) }]);
  };

  if (picking || !locale)
    return (
      <div className="clinic">
        <h1>환자 언어를 고르세요</h1>
        <p className="muted">환자에게 직접 고르게 해도 됩니다. 고른 뒤 버튼을 누르면 그 언어로 띄우고 읽어 줍니다.</p>
        <LangGrid
          value={locale}
          onChange={(l) => {
            setLocale(l);
            setPicking(false);
          }}
          first={clinic.speaks}
        />
      </div>
    );

  const current = ROOMS.find((r) => r.id === room)!;
  return (
    <div className="clinic voice">
      <div className="clinic-head-row">
        <h1>음성 보드</h1>
        <button type="button" className="lang-button" onClick={() => setPicking(true)}>
          {koreanName(locale)} 바꾸기
        </button>
      </div>
      {!voice && (
        <p className="clinic-answer">
          이 기기에는 {koreanName(locale)} 음성이 없습니다. 누르면 글자를 크게 띄우니 화면을 환자에게 보여 주세요.
        </p>
      )}
      <div className="tabs-row" role="tablist">
        {ROOMS.map((r) => (
          <button key={r.id} type="button" role="tab" aria-selected={room === r.id} onClick={() => setRoom(r.id)}>
            {r.title}
          </button>
        ))}
      </div>
      <div className="voice-grid">
        {current.keys.map((k) => (
          <button key={k} type="button" className="voice-btn" onClick={() => play(k)}>
            <Volume2 size={20} aria-hidden />
            <span>{KO[k]}</span>
          </button>
        ))}
      </div>

      {open && (
        <div className="voice-show" role="dialog" aria-label="환자에게 보여 주기" onClick={() => setOpen(null)}>
          <button type="button" className="call-close" aria-label="닫기">
            <X />
          </button>
          <p className="voice-own" lang={locale} dir={rtl(locale) ? "rtl" : "ltr"}>
            {textIn(dicts[locale], locale, open)}
          </p>
          <p className="voice-ko" lang="ko">
            {KO[open]}
          </p>
        </div>
      )}
      <p className="muted small">외국어 문장은 LLM 번역 초안이며 원어민·의료진 검수 전입니다.</p>
    </div>
  );
}
