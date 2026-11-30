// 다국어 대기 호출(세 쪽 합본 7번). 낯선 이름을 불러도 본인이 못 알아들어 간호사가 대기실을 찾아다니는 문제.
// 접수 때 번호를 주고, 부를 때 이 화면이 번호와 문장을 환자 언어·한국어·영어로 크게 띄우고 기기 음성으로 읽는다.
// 서버가 없어서 환자 휴대폰으로 보내지는 못한다 — 대기실 쪽 화면(태블릿·모니터)이나 이 기기를 보여 준다.
import { useState } from "react";
import { BellRing, Minus, Plus, Volume2, X } from "lucide-react";
import { KO } from "../../i18n";
import { format } from "../../i18n";
import { koreanName, LOCALES, nativeName, type Locale } from "../../i18n/locales";
import { useClinic } from "../../clinic/profile";
import { speak, textIn, useDicts, useVoices, voiceFor } from "../../clinic/lang";
import { LangGrid } from "../../clinic/LangPick";

type Called = { n: number; locale: Locale; room: boolean };
const rtl = (l: Locale) => LOCALES.find((x) => x.code === l)?.rtl ?? false;

export function ClinicCall() {
  const clinic = useClinic();
  const [n, setN] = useState(1);
  const [locale, setLocale] = useState<Locale | null>(clinic.speaks[0] ?? null);
  const [room, setRoom] = useState(false);
  const [shown, setShown] = useState<Called | null>(null);
  const [log, setLog] = useState<Called[]>([]);
  const dicts = useDicts(locale ? [locale, "en-US"] : ["en-US"]);
  useVoices();

  const key = (c: Called): "call.room" | "call.come" => (c.room ? "call.room" : "call.come");
  const say = (c: Called) => {
    const own = textIn(dicts[c.locale], c.locale, key(c), { n: c.n });
    const ko = format(KO[key(c)], { n: c.n });
    speak([
      { locale: c.locale, text: own },
      { locale: "ko-KR", text: ko },
    ]);
  };
  const call = () => {
    if (!locale) return;
    const c = { n, locale, room };
    setShown(c);
    setLog([c, ...log].slice(0, 8));
    say(c);
  };

  if (shown) {
    const own = textIn(dicts[shown.locale], shown.locale, key(shown), { n: shown.n });
    return (
      <div className="call-display" role="dialog" aria-label="호출 화면">
        <button type="button" className="call-close" onClick={() => setShown(null)} aria-label="닫기">
          <X />
        </button>
        <p className="call-number" dir="ltr">
          {shown.n}
        </p>
        <p className="call-own" lang={shown.locale} dir={rtl(shown.locale) ? "rtl" : "ltr"}>
          {own}
        </p>
        <p className="call-ko" lang="ko">
          {format(KO[key(shown)], { n: shown.n })}
        </p>
        {shown.locale !== "en-US" && (
          <p className="call-en" lang="en">
            {textIn(dicts["en-US"], "en-US", key(shown), { n: shown.n })}
          </p>
        )}
        <button type="button" onClick={() => say(shown)}>
          <Volume2 size={20} aria-hidden /> 다시 읽기
        </button>
        {!voiceFor(shown.locale) && (
          <p className="muted small">이 기기에는 {koreanName(shown.locale)} 음성이 없어 한국어로만 읽고, 글자는 그대로 보입니다.</p>
        )}
      </div>
    );
  }

  return (
    <div className="clinic">
      <h1>다국어 대기 호출</h1>
      <p className="muted">
        접수할 때 환자에게 번호를 알려 주세요(접수 번호표나 질문지 화면에 적어 주면 됩니다). 부를 때는 번호와 언어를
        고르고 ‘호출’을 누릅니다. 대기실에 둔 태블릿이나 모니터로 이 화면을 열어 두면 좋습니다.
      </p>

      <section className="call-pad">
        <span className="call-label">번호</span>
        <div className="call-counter">
          <button type="button" aria-label="하나 빼기" onClick={() => setN(Math.max(1, n - 1))}>
            <Minus />
          </button>
          <input
            inputMode="numeric"
            value={n}
            aria-label="호출 번호"
            onChange={(e) => setN(Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1))}
          />
          <button type="button" aria-label="하나 더하기" onClick={() => setN(n + 1)}>
            <Plus />
          </button>
        </div>
        <div className="seg2" role="group" aria-label="어디로">
          <button type="button" aria-pressed={!room} onClick={() => setRoom(false)}>
            접수대로
          </button>
          <button type="button" aria-pressed={room} onClick={() => setRoom(true)}>
            진료실로
          </button>
        </div>
      </section>

      <h2>환자 언어</h2>
      <LangGrid value={locale} onChange={setLocale} first={clinic.speaks} />

      <div className="call-go">
        <button type="button" className="primary" disabled={!locale} onClick={call}>
          <BellRing size={20} aria-hidden /> {n}번 호출{locale ? ` · ${nativeName(locale)}` : ""}
        </button>
        <button type="button" disabled={!locale} onClick={() => setN(n + 1)}>
          다음 번호
        </button>
      </div>

      {log.length > 0 && (
        <section>
          <h2>최근 호출</h2>
          <ul className="call-log">
            {log.map((c, i) => (
              <li key={i}>
                <button type="button" onClick={() => setShown(c)}>
                  <b>{c.n}번</b> {koreanName(c.locale)} · {c.room ? "진료실" : "접수대"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="muted small">
        서버를 붙이면 환자 휴대폰에 직접 띄울 수 있습니다(README 남은 일). 지금은 이 화면과 기기 음성만 씁니다. 환자
        이름은 넣지 않습니다.
      </p>
    </div>
  );
}
