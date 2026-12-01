// 영문 제증명 작성 보조(세 쪽 합본 1번). 의사가 상병코드·날짜·표준 문장을 고르면 영문 서식이 나온다.
// 지불 근거가 가장 선명한 도구다 — 제증명 수수료는 의원의 비급여 수입이고, 영문 작성에 20분씩 쓰던 일을 줄인다.
// 환자 정보는 이 화면(메모리)에만 있고 저장하지 않는다. 발급은 의사가 내용을 확인하고 서명·날인한 뒤에 한다.
// 환자 한 명 화면에서 열면(#/clinic/cert/v/<방문>) 그 환자의 이름과 온 날을 미리 채운다.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Plus, Printer, X } from "lucide-react";
import { findKcd, type Kcd } from "../../content/kcd";
import { saveClinic, today, useClinic } from "../../clinic/profile";
import { useAccount } from "../../clinic/account";
import { useRoute } from "../../app/router";
import { Choice, Steps } from "../../clinic/Steps";

type Kind = "cert" | "visit" | "opinion";
const KINDS: { id: Kind; ko: string; en: string; note: string }[] = [
  { id: "cert", ko: "진단서", en: "Medical Certificate", note: "상병과 치료·휴식 기간. 학교 결석, 보험 청구에 가장 많이 씁니다." },
  { id: "visit", ko: "진료확인서·통원확인서", en: "Certificate of Medical Treatment", note: "언제 진료받았는지. 학교 출석 인정에 자주 씁니다." },
  { id: "opinion", ko: "소견서", en: "Medical Opinion", note: "의사 소견을 문장으로. 다른 병원에 보내거나 학교에 설명할 때." },
];

const PURPOSES = ["the school", "the insurance company", "the employer", "the immigration office"];

const en = (iso: string) =>
  iso ? new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "____";

export function ClinicCert() {
  const clinic = useClinic();
  const [kind, setKind] = useState<Kind>("cert");
  const [p, setP] = useState({ name: "", sex: "", dob: "", nation: "", id: "" });
  const [dx, setDx] = useState<(Kcd & { final: boolean })[]>([]);
  const [q, setQ] = useState("");
  const [own, setOwn] = useState({ code: "", en: "" });
  const [d, setD] = useState({ onset: "", seen: today(), from: today(), to: "", back: "", days: "3", weeks: "2", visits: today() });
  const [use, setUse] = useState<Record<string, boolean>>({ seen: true, rest: false, absent: false, back: false, weeks: false, noAdmit: false, purpose: true });
  const [purpose, setPurpose] = useState(PURPOSES[0]);
  const [remark, setRemark] = useState("");
  const [doc, setDoc] = useState({ name: "", license: "" });
  const route = useRoute();
  const { server } = useAccount();
  const visit = route[2] === "v" ? route[3] : undefined;
  useEffect(() => {
    if (!visit || !server) return;
    let alive = true;
    server
      .visit(visit)
      .then((v) => {
        if (!alive) return;
        setP((prev) => (prev.name ? prev : { ...prev, name: v.name }));
        setD((prev) => ({ ...prev, seen: v.day, from: v.day, visits: v.day }));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [visit, server]);
  const found = useMemo(() => findKcd(q).slice(0, 8), [q]);

  const sentences = [
    use.seen && `The patient was examined at our clinic on ${en(d.seen)}.`,
    use.rest && `The patient is advised to rest at home for ${d.days} day(s), from ${en(d.from)} to ${en(d.to)}.`,
    use.absent && "During this period, the patient is unable to attend classes or work.",
    use.back && `The patient is fit to return to classes or work from ${en(d.back)}.`,
    use.weeks && `The patient requires outpatient treatment for approximately ${d.weeks} week(s).`,
    use.noAdmit && "Hospital admission is not required at present.",
    remark.trim(),
    use.purpose && `This certificate is issued at the patient's request for submission to ${purpose}.`,
  ].filter(Boolean) as string[];

  const check = (id: string, label: string, ko: string, extra?: ReactNode) => (
    <label className={"clinic-pick" + (use[id] ? " on" : "")} key={id}>
      <input type="checkbox" checked={Boolean(use[id])} onChange={() => setUse({ ...use, [id]: !use[id] })} />
      <span className="clinic-pick-text">
        <span className="pick-label">{label}</span>
        <small>
          {ko} {extra}
        </small>
      </span>
    </label>
  );
  const date = (key: keyof typeof d, label: string) => (
    <label className="field inline">
      <span>{label}</span>
      <input type="date" value={d[key]} onChange={(e) => setD({ ...d, [key]: e.target.value })} />
    </label>
  );
  const text = (value: string, set: (v: string) => void, label: string, hint?: string) => (
    <label className="field">
      <span>{label}</span>
      <input value={value} onChange={(e) => set(e.target.value)} />
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
  const k = KINDS.find((x) => x.id === kind)!;

  return (
    <div className="clinic cert">
      <div className="no-print">
        <Steps
          doneLabel="인쇄"
          onDone={() => window.print()}
          steps={[
            {
              title: "어떤 서류를 만들까요?",
              lead: "영문 서식만 만들어 드립니다. 발급 여부와 내용은 의사가 정합니다.",
              body: (
                <div className="options" role="radiogroup">
                  {KINDS.map((x) => (
                    <Choice key={x.id} on={kind === x.id} onClick={() => setKind(x.id)} title={`${x.ko} · ${x.en}`} note={x.note} />
                  ))}
                </div>
              ),
            },
            {
              title: "환자 정보",
              lead: "여권·외국인등록증과 같은 영문 철자로 적으세요. 이 화면에만 있고 저장하지 않습니다.",
              body: (
                <div className="fields">
                  {text(p.name, (v) => setP({ ...p, name: v }), "Name (영문 성명)", "예: KIM ALIYA — 성과 이름 순서는 여권 그대로")}
                  <div className="seg2" role="group" aria-label="성별">
                    {["Male", "Female"].map((s) => (
                      <button key={s} type="button" aria-pressed={p.sex === s} onClick={() => setP({ ...p, sex: s })}>
                        {s === "Male" ? "남 Male" : "여 Female"}
                      </button>
                    ))}
                  </div>
                  <label className="field inline">
                    <span>Date of birth (생년월일)</span>
                    <input type="date" value={p.dob} onChange={(e) => setP({ ...p, dob: e.target.value })} />
                  </label>
                  {text(p.nation, (v) => setP({ ...p, nation: v }), "Nationality (국적, 영문)", "예: Uzbekistan")}
                  {text(p.id, (v) => setP({ ...p, id: v }), "Passport / ARC No. (여권·외국인등록번호, 필요할 때만)")}
                </div>
              ),
            },
            {
              title: kind === "visit" ? "상병(선택)" : "상병을 고르세요",
              lead: "코드·한국어·영어로 찾습니다. 목록은 흔한 외래 상병 55개(시제품)입니다. 차트의 상병코드와 대조하세요.",
              body: (
                <>
                  <input className="search-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="예: J06, 위염, gastritis" />
                  <ul className="kcd-list">
                    {found.map((x) => (
                      <li key={x.code}>
                        <button
                          type="button"
                          disabled={dx.some((y) => y.code === x.code) || dx.length >= 3}
                          onClick={() => setDx([...dx, { ...x, final: true }])}
                        >
                          <b>{x.code}</b> {x.ko}
                          <small lang="en">{x.en}</small>
                          <Plus size={16} aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div className="kcd-own">
                    <input value={own.code} onChange={(e) => setOwn({ ...own, code: e.target.value })} placeholder="코드" aria-label="직접 적는 코드" />
                    <input value={own.en} onChange={(e) => setOwn({ ...own, en: e.target.value })} placeholder="영문 상병명 직접 적기" aria-label="직접 적는 영문 상병명" />
                    <button
                      type="button"
                      disabled={!own.en.trim() || dx.length >= 3}
                      onClick={() => {
                        setDx([...dx, { code: own.code.trim(), ko: "직접 적음", en: own.en.trim(), final: true }]);
                        setOwn({ code: "", en: "" });
                      }}
                    >
                      더하기
                    </button>
                  </div>
                  {dx.length > 0 && (
                    <ol className="kcd-picked">
                      {dx.map((x, i) => (
                        <li key={x.code + i}>
                          <b>{x.code}</b> {x.en}
                          <div className="seg2" role="group" aria-label="진단 구분">
                            <button type="button" aria-pressed={!x.final} onClick={() => setDx(dx.map((y, j) => (j === i ? { ...y, final: false } : y)))}>
                              임상적 추정
                            </button>
                            <button type="button" aria-pressed={x.final} onClick={() => setDx(dx.map((y, j) => (j === i ? { ...y, final: true } : y)))}>
                              최종
                            </button>
                          </div>
                          <button type="button" className="icon" aria-label="빼기" onClick={() => setDx(dx.filter((_, j) => j !== i))}>
                            <X size={16} />
                          </button>
                        </li>
                      ))}
                    </ol>
                  )}
                </>
              ),
            },
            {
              title: kind === "visit" ? "진료받은 날" : "날짜와 소견 문장",
              lead: "켜는 문장만 서류에 들어갑니다. 한국어 뜻을 아래에 적어 두었습니다.",
              body:
                kind === "visit" ? (
                  <label className="field">
                    <span>진료일(쉼표로 여러 날)</span>
                    <input value={d.visits} onChange={(e) => setD({ ...d, visits: e.target.value })} placeholder="2026-11-28, 2026-11-30" />
                  </label>
                ) : (
                  <>
                    <div className="fields two">
                      {date("onset", "발병일 Onset")}
                      {date("seen", "진찰일 Examined")}
                    </div>
                    <div className="clinic-picks">
                      {check("seen", "The patient was examined at our clinic on …", "위 날짜에 진찰함")}
                      {check(
                        "rest",
                        `Rest at home for ${d.days} day(s), from … to …`,
                        "집에서 쉬어야 함",
                        <span className="fields two inline-fields">
                          <input aria-label="일수" inputMode="numeric" value={d.days} onChange={(e) => setD({ ...d, days: e.target.value })} />
                          {date("from", "부터")}
                          {date("to", "까지")}
                        </span>,
                      )}
                      {check("absent", "Unable to attend classes or work during this period", "이 기간 등교·출근 불가")}
                      {check("back", "Fit to return to classes or work from …", "이 날부터 등교·출근 가능", date("back", "복귀일"))}
                      {check(
                        "weeks",
                        `Outpatient treatment for about ${d.weeks} week(s)`,
                        "약 몇 주 통원 치료 필요",
                        <input aria-label="주 수" inputMode="numeric" value={d.weeks} onChange={(e) => setD({ ...d, weeks: e.target.value })} />,
                      )}
                      {check("noAdmit", "Hospital admission is not required at present", "입원은 필요하지 않음")}
                      {check(
                        "purpose",
                        "Issued at the patient's request for submission to …",
                        "제출처",
                        <select value={purpose} onChange={(e) => setPurpose(e.target.value)}>
                          {PURPOSES.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>,
                      )}
                    </div>
                    <label className="field">
                      <span>소견(영문으로 직접)</span>
                      <textarea rows={3} value={remark} onChange={(e) => setRemark(e.target.value)} />
                    </label>
                  </>
                ),
            },
            {
              title: "발급하는 의사와 의원",
              lead: "의원 정보는 첫 설정에 저장된 것을 씁니다. 의사 이름과 면허번호는 이 화면에만 있습니다.",
              body: (
                <div className="fields">
                  {text(doc.name, (v) => setDoc({ ...doc, name: v }), "Physician (의사 영문 이름)")}
                  {text(doc.license, (v) => setDoc({ ...doc, license: v }), "License No. (면허번호)")}
                  {text(clinic.nameEn, (v) => saveClinic({ nameEn: v }), "Clinic (영문 의원 이름)")}
                  {text(clinic.addressEn, (v) => saveClinic({ addressEn: v }), "Address (영문 주소)")}
                  {text(clinic.phone, (v) => saveClinic({ phone: v }), "Tel")}
                </div>
              ),
            },
            {
              title: "미리 보고 인쇄하세요",
              lead: "인쇄한 뒤 의사가 내용을 확인하고 서명·날인합니다. 진단서는 의료법상 의사가 발급하는 서류입니다.",
              body: (
                <button type="button" className="primary" onClick={() => window.print()}>
                  <Printer size={18} aria-hidden /> 인쇄
                </button>
              ),
            },
          ]}
        />
      </div>

      <article className="cert-paper">
        <h1>{k.en}</h1>
        <table className="cert-table">
          <tbody>
            <tr>
              <th>Name</th>
              <td>{p.name || "____"}</td>
              <th>Sex</th>
              <td>{p.sex || "____"}</td>
            </tr>
            <tr>
              <th>Date of birth</th>
              <td>{p.dob ? en(p.dob) : "____"}</td>
              <th>Nationality</th>
              <td>{p.nation || "____"}</td>
            </tr>
            {p.id && (
              <tr>
                <th>Passport / ARC No.</th>
                <td colSpan={3}>{p.id}</td>
              </tr>
            )}
          </tbody>
        </table>
        {dx.length > 0 && (
          <table className="cert-table dx">
            <thead>
              <tr>
                <th>Code (KCD)</th>
                <th>Diagnosis</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {dx.map((x, i) => (
                <tr key={i}>
                  <td>{x.code}</td>
                  <td>{x.en}</td>
                  <td>{x.final ? "Final" : "Provisional"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {kind === "visit" ? (
          <>
            <p>This is to certify that the above patient received outpatient treatment at our clinic on the following date(s):</p>
            <ul>
              {d.visits
                .split(/[,\s]+/)
                .filter(Boolean)
                .map((v) => (
                  <li key={v}>{/^\d{4}-\d{2}-\d{2}$/.test(v) ? en(v) : v}</li>
                ))}
            </ul>
          </>
        ) : (
          <>
            {kind === "cert" && d.onset && <p>Date of onset: {en(d.onset)}</p>}
            <div className="cert-remarks">
              <h2>{kind === "opinion" ? "Medical opinion" : "Remarks"}</h2>
              {sentences.map((s, i) => (
                <p key={i}>{s}</p>
              ))}
            </div>
          </>
        )}
        <p>I hereby certify that the above is true and correct.</p>
        <div className="cert-sign">
          <p>Date of issue: {en(today())}</p>
          <p>
            Physician: {doc.name || "____________"} &nbsp; License No.: {doc.license || "________"}
          </p>
          <p>Signature / Seal: ______________________</p>
          <p className="cert-clinic">
            {clinic.nameEn || clinic.name || "____"}
            {clinic.addressEn && <br />}
            {clinic.addressEn}
            {clinic.phone && <br />}
            {clinic.phone && "Tel. " + clinic.phone}
          </p>
        </div>
      </article>
    </div>
  );
}
