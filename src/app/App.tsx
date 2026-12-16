import { useEffect, useRef, useState, type ComponentType, type RefObject } from "react";
import { ArrowLeft, BookOpen, Check, Globe, GraduationCap, House, MapPin, MessagesSquare, Phone, RefreshCw } from "lucide-react";
import { useI18n, type MessageKey } from "../i18n";
import { LOCALES } from "../i18n/locales";
import { go, href, useRoute } from "./router";
import { Home } from "../pages/Home";
import { Intake } from "../pages/Intake";
import { CardView } from "../pages/CardView";
import { ShowMode } from "../pages/ShowMode";
import { Medicine, MedsMenu } from "../pages/Medicine";
import { FromHome } from "../pages/FromHome";
import { Places } from "../pages/Places";
import { Condition, Info } from "../pages/Info";
import { GuideColumn, GuideCompare } from "../pages/Guide";
import { Community } from "../pages/Community";
import { Campus } from "../pages/Campus";
import { Welcome } from "../pages/Welcome";
import { ClinicHome } from "../pages/clinic/Home";
import { ClinicStart } from "../pages/clinic/Start";
import { ClinicSheet } from "../pages/clinic/SheetBuilder";
import { ClinicReady } from "../pages/clinic/Ready";
import { ClinicKit } from "../pages/clinic/Kit";
import { ClinicGuide } from "../pages/clinic/Guide";
import { ClinicTraining } from "../pages/clinic/Training";
import { ClinicConsent } from "../pages/clinic/Consent";
import { ClinicCert } from "../pages/clinic/Cert";
import { ClinicHomeCare } from "../pages/clinic/HomeCareBuilder";
import { ClinicCall } from "../pages/clinic/Call";
import { ClinicVoice } from "../pages/clinic/Voice";
import { ClinicReport } from "../pages/clinic/Report";
import { ClinicListing } from "../pages/clinic/Listing";
import { ClinicLanguages } from "../pages/clinic/Languages";
import { ClinicClosed } from "../pages/clinic/Closed";
import { ClinicQr, Sheet } from "../pages/Sheet";
import { HomeCare } from "../pages/HomeCare";
import { Visit } from "../pages/Visit";
import { Privacy } from "../pages/Privacy";
import { Me, TestBar } from "../pages/Me";
import { Bring } from "../pages/Bring";
import { Allergy } from "../pages/Allergy";
import { Arrival } from "../pages/Arrival";
import { TEST_CLINIC, TEST_PATIENT } from "../lib/testMode";
import { endClinicTest, restartClinicTest, startClinicTest } from "../clinic/testSeed";
import { AgreePage, ClinicSettings, SignInPage } from "../pages/clinic/Account";
import { useAccount, useProfileSync } from "../clinic/account";
import { useClinic } from "../clinic/profile";
import { ClinicPatients } from "../pages/clinic/Patients";
import { decodeOwn, decodeSheet } from "../content/desk";

/** 병·의원 화면들. 주소의 두 번째 칸(#/clinic/<page>)으로 고른다. */
const CLINIC_PAGES: Record<string, ComponentType> = {
  settings: ClinicSettings,
  account: ClinicSettings,
  patients: ClinicPatients,
  start: ClinicStart,
  sheet: ClinicSheet,
  ready: ClinicReady,
  kit: ClinicKit,
  guide: ClinicGuide,
  training: ClinicTraining,
  consent: ClinicConsent,
  cert: ClinicCert,
  homecare: ClinicHomeCare,
  call: ClinicCall,
  voice: ClinicVoice,
  report: ClinicReport,
  listing: ClinicListing,
  closed: ClinicClosed,
  languages: ClinicLanguages,
};
import { NaruMark } from "../components/art";
import { useAudience, useSchool } from "../state/prefs";
import { useCard } from "../state/card";
import { applyUpdate, useUpdateReady } from "../lib/update";
import { BottomSheet } from "../components/BottomSheet";
import { SchoolHead } from "../components/SchoolHead";
import { enter, navDirection } from "../lib/motion";

const NAV: { to: string; key: MessageKey; Icon: typeof House }[] = [
  { to: "home", key: "nav.home", Icon: House },
  { to: "places", key: "nav.places", Icon: MapPin },
  { to: "school", key: "nav.school", Icon: GraduationCap },
  { to: "info", key: "nav.guide", Icon: BookOpen },
];

function LanguageDialog({ onClose }: { onClose: () => void }) {
  const { t, locale, setLocale } = useI18n();
  return (
    <BottomSheet title={t("lang.title")} onClose={onClose}>
      {(close) => (
        <>
          <a className="button quiet wide language-setup" href={href("welcome")} onClick={onClose}>{t("welcome.setup")}</a>
          <div className="langs">
            {LOCALES.map((l) => (
              <button
                key={l.code}
                type="button"
                lang={l.code}
                dir={l.rtl ? "rtl" : "ltr"}
                aria-pressed={l.code === locale}
                onClick={async () => {
                  await setLocale(l.code);
                  close();
                }}
              >
                {l.native}
                {l.code === locale && <Check size={16} aria-hidden />}
              </button>
            ))}
          </div>
        </>
      )}
    </BottomSheet>
  );
}

function schoolSection([page, view]: string[]) {
  if (page === "community" && view !== "post" && view !== "write") return "board";
  if (page === "school" || page === "campus") {
    if (view?.startsWith("buddy")) return "buddy";
    if (view !== "insurance") return "support";
  }
  return null;
}

/** Slides the new screen in from the side it comes from, once per address change. */
function useScreenMotion(route: string[], main: RefObject<HTMLElement | null>) {
  const last = useRef<string[] | null>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
    const from = last.current;
    last.current = route;
    if (from) {
      const direction = navDirection(from, route);
      if (!(schoolSection(from) && schoolSection(route))) enter(main.current, direction);
    }
  }, [route.join("/")]);
}

/** The screen one step up, and the name to put on the link back to it. A tab's own screen returns null:
 *  the tab bar is already its way out. So does the board, which carries its own back inside a post. */
function upFrom(route: string[]): { to: string[]; key: MessageKey } | null {
  const [head, ...rest] = route;
  // 약과 증상 카드는 탭이 아니다(2026-12-06, 4탭). 첫 화면에서도 홈으로 돌아갈 길을 둔다.
  if ((head === "meds" || head === "card") && !rest.length) return { to: ["home"], key: "nav.home" };
  if (!rest.length) return null;
  if (head === "meds") return { to: ["meds"], key: "med.title" };
  if (head === "card" && ["view", "info"].includes(rest[0])) return { to: ["card"], key: "tab.card" };
  // #/info/flags, #/info/first-visit and #/school/<section> are places on a tab's own screen.
  if (head === "info" && rest[0] === "guide") return { to: ["info", "articles"], key: "guide.columns" };
  if (head === "info" && rest[0] === "insurance" && rest[1]) return { to: ["info", "insurance"], key: "insurance.title" };
  if (head === "info") return { to: ["info"], key: "nav.guide" };
  if (head === "places" && ["departments", "official"].includes(rest[0])) return { to: ["places"], key: "nav.places" };
  if (head === "school" && rest[0] === "buddy") return null;
  if (head === "school" && (rest[0] === "buddy-new" || rest[0] === "buddy-mine")) return { to: ["school", "buddy"], key: "buddy.board" };
  if (head === "school") return { to: ["school"], key: "nav.school" };
  if (head === "me") return { to: ["me"], key: "me.title" };
  return null;
}

function Page({ route, hasSchool }: { route: string[]; hasSchool: boolean }) {
  const [head, ...rest] = route;
  switch (head) {
    case "card":
      if (rest[0] === "view") return <CardView />;
      if (rest[0] === "show") return <ShowMode />;
      if (rest[0] === "info" && rest[1]) return <Condition id={rest[1]} />;
      return <Intake start={rest[0]} />;
    case "meds":
      if (rest[0] === "home") return <FromHome />;
      if (rest[0] === "korea") return <Medicine />;
      return <MedsMenu />;
    case "places":
      return <Places />;
    case "me":
      return <Me route={rest} />;
    case "info":
      if (rest[0] === "guide" && rest[1]) return <GuideColumn id={rest[1]} />;
      if (rest[0] === "compare") return <GuideCompare />;
      if (rest[0] === "bring") return <Bring />;
      if (rest[0] === "allergy") return <Allergy />;
      if (rest[0] === "arrival") return <Arrival />;
      return <Info id={rest[0]} action={rest[1]} />;
    case "community":
      return <Community route={rest} hasSchool={hasSchool} />;
    case "school":
    case "campus":
      if (rest[0] === "insurance") return <Info id="insurance" />;
      return hasSchool || rest[0]?.startsWith("buddy") ? <Campus focus={rest[0]} /> : <Community route={[]} hasSchool={false} />;
    default:
      return <Home />;
  }
}

/** The desk's own shell: Korean, no tab bar, and a way back to the patient app on the same phone. */
/** 병·의원 화면은 로그인해야 쓴다(2026-12-01). 순서: 로그인 → 환자 정보 처리 조건 동의 → 의원 첫 설정 → 첫 화면(오늘 온 환자).
 *  첫 설정(이름·응대 언어)을 마치기 전에는 첫 설정 화면만 보인다. 그 뒤 기본 질문지로 넘어간다(Start.tsx). */
function ClinicGate({ page }: { page?: string }) {
  const account = useAccount();
  const device = useClinic();
  useProfileSync();
  if (!account.ready) return <p className="muted">불러오는 중…</p>;
  if (account.live && !account.session) return <SignInPage />;
  if (!account.clinic?.agreedAt) return <AgreePage />;
  // 기기 설정이 아직 이 계정 것으로 맞춰지기 전(새 기기에서 막 로그인)에는 잠깐 기다린다.
  if (device.owner !== account.clinic.code) return <p className="muted">불러오는 중…</p>;
  const first = !device.setupAt;
  const Page = first ? ClinicStart : (page && CLINIC_PAGES[page]) || ClinicHome;
  return <Page key={first ? "start" : page ?? ""} />;
}

function ClinicShell({ route }: { route: string[] }) {
  const main = useRef<HTMLElement>(null);
  useScreenMotion(route, main);
  const page = route[1];
  const account = useAccount();
  const device = useClinic();
  const inside = account.ready && (!account.live || !!account.session) && !!account.clinic?.agreedAt && !!device.setupAt;
  return (
    <>
      <header className="topbar" lang="ko" dir="ltr">
        <a className="brand" href={href("clinic")} aria-label="NARU">
          <NaruMark />
          <span className="brand-word" aria-hidden>
            NARU
          </span>
          <span className="badge">병·의원</span>
        </a>
        <div className="top-actions">
          <a className="button quiet" href={href("welcome")}>
            환자용으로 바꾸기
          </a>
        </div>
      </header>
      {!account.live && !TEST_CLINIC && <div className="review-tools" lang="ko"><span>화면 검토</span><button type="button" onClick={startClinicTest}>예시 의원 열기</button></div>}
      {/* 테스트 단계 전용(2026-12-02): 테스트 계정으로 들어와 있을 때. 공개 출시 때 지운다. */}
      {TEST_CLINIC && (
        <div className="test-bar" lang="ko" dir="ltr" role="status">
          <span>예시 의원</span>
          <span className="row">
            <button type="button" onClick={restartClinicTest}>
              가입부터 다시
            </button>
            <button type="button" onClick={endClinicTest}>
              테스트 끝내기
            </button>
          </span>
        </div>
      )}
      <main ref={main} tabIndex={-1} lang="ko" dir="ltr">
        {/* 환자 목록·한 명 화면은 날짜·목록으로 돌아가는 단추가 따로 있다. */}
        {page && page !== "patients" && inside && (
          <a className="page-back" href={href("clinic")}>
            <ArrowLeft className="flip" size={18} aria-hidden /> 오늘 온 환자
          </a>
        )}
        <ClinicGate key={route.slice(1).join("/")} page={page} />
        <footer className="foot">NARU는 진단하지 않으며 진료 건수에 연동된 대가를 받지 않습니다.</footer>
      </main>
    </>
  );
}

export function App() {
  const { t, locale } = useI18n();
  const route = useRoute();
  const [languageOpen, setLanguageOpen] = useState(false);
  const main = useRef<HTMLElement>(null);
  const tabbar = useRef<HTMLElement>(null);
  const showMode = route[0] === "card" && route[1] === "show";
  const school = useSchool();
  const audience = useAudience();
  const { lines } = useCard();
  const updateReady = useUpdateReady();
  // A new version applies by itself when nothing would be lost; mid-card it waits for the student's tap.
  const cardInProgress = lines.length > 0;
  useEffect(() => {
    if (updateReady && !cardInProgress) applyUpdate();
  }, [updateReady, cardInProgress]);

  useScreenMotion(route, main);

  // Sticky step buttons sit right above the tab bar, whose height depends on the language.
  useEffect(() => {
    const bar = tabbar.current;
    if (!bar) return;
    // The bar lets each tab take the width its longest word needs. Two things can still go wrong in a long
    // language: the six labels overrun the bar, or one long label squeezes its neighbours under a thumb's
    // width. Either one steps the label size down once -- never a break inside a word, never below 12px.
    const fits = () => {
      if (bar.scrollWidth > bar.clientWidth + 1) return false;
      return [...bar.children].every((tab) => tab.getBoundingClientRect().width >= 47.5);
    };
    const sync = () => {
      for (const size of [14, 13, 12]) {
        bar.style.setProperty("--tab-fs", size + "px");
        if (fits()) break;
      }
      document.documentElement.style.setProperty("--tab-h", bar.offsetHeight + "px");
    };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [showMode, locale, school, route[0] === "welcome"]);

  // A desk's QR opens straight into the question sheet. Whoever scanned it may never have opened NARU
  // before, so it must not wait behind the welcome screen.
  if (route[0] === "q")
    return (
      <main ref={main} tabIndex={-1} className="welcome-main">
        <Sheet picked={decodeSheet(route[1])} own={decodeOwn(route[2])} />
      </main>
    );

  // 의원 계정의 접수 QR. 질문지는 서버에서 오고, 환자가 동의하면 답을 그 의원에 보낼 수 있다.
  if (route[0] === "c" && route[1])
    return (
      <main ref={main} tabIndex={-1} className="welcome-main">
        <ClinicQr code={route[1]} />
      </main>
    );

  // 의원에 답을 보낸 환자의 휴대폰 화면. 의원이 보낸 호출·질문·서류가 여기로 온다.
  if (route[0] === "v" && route[1])
    return (
      <main ref={main} tabIndex={-1} className="welcome-main">
        <Visit id={route[1]} />
      </main>
    );

  if (route[0] === "privacy")
    return (
      <main ref={main} tabIndex={-1} className="welcome-main">
        <Privacy />
      </main>
    );

  // 진료가 끝난 뒤 의원 화면의 QR로 받은 귀가·복약 안내와 약국 카드. 질문지처럼 처음 화면을 거치지 않는다.
  if (route[0] === "r")
    return (
      <main ref={main} tabIndex={-1} className="welcome-main">
        <HomeCare code={route[1]} next={route[2]} />
      </main>
    );

  // First run (nothing chosen yet) or #/welcome: the welcome screen, without the app shell.
  // The desk never picks a school, so only a patient is held back by that choice.
  if (audience === null || (audience !== "clinic" && school === null) || route[0] === "welcome")
    return (
      <main ref={main} tabIndex={-1} className="welcome-main">
        <Welcome
          start={route[1] === "school" ? 3 : 1}
          onDone={(who) => go(who === "clinic" ? "clinic" : route[1] === "school" ? "school" : "home")}
        />
      </main>
    );

  if (audience === "clinic") return <ClinicShell route={route} />;

  if (showMode)
    return (
      <main ref={main} tabIndex={-1} className="show-main">
        <ShowMode />
      </main>
    );

  const hasSchool = audience === "student" && school !== null && school !== "none";
  const communityTab = hasSchool ? "school" : "community";
  const section = ["community", "campus", "school"].includes(route[0]) ? communityTab : ["meds", "card"].includes(route[0]) ? "home" : route[0];
  const up = upFrom(route);
  const schoolTab = schoolSection(route);
  return (
    <>
      <header className="topbar">
        <a className="brand" href={href("home")} aria-label="NARU">
          <NaruMark />
          <span className="brand-word" aria-hidden>
            NARU
          </span>
        </a>
        <div className="top-actions">
          {/* 내 정보와 알림은 홈 맨 위 인사 옆에 있다(2026-12-07). */}
          <button type="button" className="lang-button" onClick={() => setLanguageOpen(true)}>
            <Globe size={18} aria-hidden />
            <span lang={locale}>{LOCALES.find((l) => l.code === locale)?.native}</span>
          </button>
          <a className="sos" href="tel:119" aria-label={"119 " + t("place.er")}>
            <Phone size={16} aria-hidden />
            119
          </a>
        </div>
      </header>
        {TEST_PATIENT && <TestBar />}
        {import.meta.env.DEV && route[0] !== "me" && <div className="review-tools"><span>{t("common.sample")}</span><a href={href("welcome")}>{t("welcome.setup")}</a></div>}
      {languageOpen && <LanguageDialog onClose={() => setLanguageOpen(false)} />}
      {updateReady && cardInProgress && (
        <div className="update-bar" role="status">
          <span>{t("app.updateReady")}</span>
          <button type="button" onClick={() => applyUpdate()}>
            <RefreshCw size={18} aria-hidden /> {t("app.updateNow")}
          </button>
        </div>
      )}
      <main ref={main} tabIndex={-1}>
        {up && (
          <a className="page-back" href={href(...up.to)}>
            <ArrowLeft className="flip" size={18} aria-hidden /> {t(up.key)}
          </a>
        )}
        {schoolTab && (hasSchool || schoolTab === "buddy") && <SchoolHead current={schoolTab} />}
        <Page route={route} hasSchool={hasSchool} />
        <footer className="foot">{t("app.notice")}</footer>
      </main>
      <nav className="tabbar" aria-label="NARU" ref={tabbar}>
        {NAV.map((tab) => tab.to === "school" && !hasSchool ? { to: "community", key: "school.board" as const, Icon: MessagesSquare } : tab).map(({ to, key, Icon }) => (
          <a key={to} href={href(to)} aria-current={section === to ? "page" : undefined}>
            <span className="tab-ic">
              <Icon size={22} strokeWidth={section === to ? 2.25 : 1.75} aria-hidden />
            </span>
            {/* A zero-width space after "·" lets "Clinic·Pharmacy" style labels wrap at the dot. */}
            <span className="tab-label">{t(key).replace(/·/g, "·​")}</span>
          </a>
        ))}
      </nav>
    </>
  );
}
