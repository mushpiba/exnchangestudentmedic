// 의원 화면이 환자 언어를 다룰 때 쓰는 것: 여러 언어를 한 번에 불러오기, 기기 음성으로 읽어 주기.
import { useEffect, useState } from "react";
import { format, loadMessages, type Dict, type MessageKey, type Params } from "../i18n";
import { LOCALES, nativeName, type Locale } from "../i18n/locales";

export const PATIENT_LOCALES = LOCALES.filter((l) => l.code !== "ko-KR").map((l) => l.code) as Locale[];

/** 여러 언어의 문구를 한꺼번에 불러온다. 다 오기 전에는 빈 객체다. */
export function useDicts(locales: Locale[]) {
  const [dicts, setDicts] = useState<Partial<Record<Locale, Dict>>>({});
  const key = locales.join(",");
  useEffect(() => {
    let alive = true;
    Promise.all(locales.map((l) => loadMessages(l).then((d) => [l, d] as const))).then((pairs) => {
      if (alive) setDicts(Object.fromEntries(pairs));
    });
    return () => {
      alive = false;
    };
  }, [key]);
  return dicts;
}

/** 한 언어의 문구. {lang}은 그 언어의 이름으로 채운다(환자 화면과 같은 규칙). */
export function textIn(dict: Dict | undefined, locale: Locale, key: MessageKey, params?: Params) {
  const raw = dict?.[key];
  return raw ? format(raw, { lang: nativeName(locale), ...params }) : "";
}

// ─── 기기 음성 ────────────────────────────────────────────────────────────────────────────
// 서버 없이 기기에 깔린 음성으로 읽는다. 우즈베크어·카자흐어·키르기스어·몽골어·네팔어 음성은 없는 기기가 많다.
// 없으면 읽지 않고 화면 글자만 보인다 — 엉뚱한 언어 음성으로 읽는 것보다 낫다.
const SPEECH: Record<Locale, string> = {
  "ko-KR": "ko-KR",
  "en-US": "en-US",
  uz: "uz-UZ",
  kk: "kk-KZ",
  ky: "ky-KG",
  "ru-RU": "ru-RU",
  "zh-CN": "zh-CN",
  "zh-TW": "zh-TW",
  "ja-JP": "ja-JP",
  "vi-VN": "vi-VN",
  "mn-MN": "mn-MN",
  "ne-NP": "ne-NP",
  "es-ES": "es-ES",
  "fr-FR": "fr-FR",
  "ar-SA": "ar-SA",
  "ur-PK": "ur-PK",
};

function voices(): SpeechSynthesisVoice[] {
  return "speechSynthesis" in window ? window.speechSynthesis.getVoices() : [];
}

/** 이 기기에 그 언어 음성이 있는지. 음성 목록은 늦게 채워지므로 화면은 useVoices로 다시 그린다. */
export function voiceFor(locale: Locale): SpeechSynthesisVoice | null {
  const want = SPEECH[locale].toLowerCase();
  const base = want.split("-")[0];
  const list = voices();
  return (
    list.find((v) => v.lang.toLowerCase().replace("_", "-") === want) ??
    list.find((v) => v.lang.toLowerCase().startsWith(base)) ??
    null
  );
}

/** 음성 목록이 바뀌면 다시 그리게 한다. */
export function useVoices() {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const update = () => setTick((n) => n + 1);
    window.speechSynthesis.addEventListener("voiceschanged", update);
    update();
    return () => window.speechSynthesis.removeEventListener("voiceschanged", update);
  }, []);
}

/** 문장들을 차례로 읽는다. 음성이 없는 언어는 건너뛴다. 읽은 언어 수를 돌려준다. */
export function speak(parts: { locale: Locale; text: string }[]): number {
  if (!("speechSynthesis" in window)) return 0;
  const synth = window.speechSynthesis;
  synth.cancel();
  let n = 0;
  for (const { locale, text } of parts) {
    const voice = voiceFor(locale);
    if (!voice || !text) continue;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = 0.9;
    synth.speak(u);
    n++;
  }
  return n;
}
