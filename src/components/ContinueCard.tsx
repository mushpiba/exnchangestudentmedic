// 홈 인사 아래의 '이어서 하기' 카드(2026-12-07). 하던 일이 있으면 그리로 바로 돌려보내고,
// 없으면 새로 온 학생이 해 둘 건강 준비를 보여 준다. 순서는 급한 것부터:
//   1) 오늘 접수한 의원  2) 만들다 만 증상 카드  3) 다 만든 증상 카드  4) 한국 첫 건강 준비(다 끝내면 사라짐)
import { ArrowRight, ClipboardList, Hospital, ShieldCheck } from "lucide-react";
import { useI18n } from "../i18n";
import { href } from "../app/router";
import { useCard } from "../state/card";
import { useArrivalDone } from "../state/arrival";
import { ARRIVAL_IDS } from "../content/arrival";
import { myVisits } from "../clinic/server";
import { useIntakeText } from "../intake/text";
import { answeredSteps, currentStep, sequence } from "../intake/sequence";
import { alerts } from "../intake/engine";

function CardProgress() {
  const { t } = useI18n();
  const { card } = useCard();
  const { text } = useIntakeText();
  if (!text) return <Shell to={href("card")} Icon={ClipboardList} label={t("cont.label")} title={t("cont.cardTitle")} />;
  if (alerts(text.bank, card.flow).some((a) => a.level !== "note"))
    return <Shell to={href("card")} Icon={Hospital} label={t("card.dangerSign")} title={t("cont.cardTitle")} />;
  const step = currentStep(text.bank, card.flow);
  if (!step)
    return <Shell to={href("card", "view")} Icon={ClipboardList} label={t("nav.card")} title={t("cont.doneTitle")} sub={t("cont.doneSub")} />;
  const n = answeredSteps(text.bank, card.flow);
  const total = sequence(text.bank, card.flow).length;
  return (
    <Shell
      to={href("card")}
      Icon={ClipboardList}
      label={t("cont.label")}
      title={t("cont.cardTitle")}
      sub={t("cont.cardSub", { n, total })}
      progress={n / Math.max(total, 1)}
    />
  );
}

function Shell({
  to, Icon, label, title, sub, progress,
}: {
  to: string;
  Icon: typeof Hospital;
  label: string;
  title: string;
  sub?: string;
  progress?: number;
}) {
  return (
    <a className="continue" href={to}>
      <span className="continue-label">
        <Icon size={16} aria-hidden /> {label}
      </span>
      <strong className="continue-title">{title}</strong>
      {sub && <span className="continue-sub">{sub}</span>}
      {progress !== undefined && (
        <span className="continue-bar" aria-hidden>
          <span style={{ width: Math.round(progress * 100) + "%" }} />
        </span>
      )}
      <ArrowRight className="flip continue-go" size={20} aria-hidden />
    </a>
  );
}

export function ContinueCard({ activeOnly = false }: { activeOnly?: boolean }) {
  const { t } = useI18n();
  const { card } = useCard();
  const done = useArrivalDone().filter((id) => (ARRIVAL_IDS as readonly string[]).includes(id)).length;
  const today = new Date().toDateString();
  const visit = myVisits().find((v) => new Date(v.at).toDateString() === today);

  if (visit && !(card.flow.main || card.flow.mainText))
    return (
      <Shell to={href("v", visit.id)} Icon={Hospital} label={t("cont.label")} title={t("cont.visitTitle")} sub={visit.clinic} />
    );
  if (card.flow.main || card.flow.mainText) return <CardProgress />;
  if (!activeOnly && done < ARRIVAL_IDS.length)
    return (
      <Shell
        to={href("info", "arrival")}
        Icon={ShieldCheck}
        label={t("cont.arrivalLabel")}
        title={t("cont.arrivalTitle")}
        sub={t("cont.arrivalSub", { done, left: ARRIVAL_IDS.length - done })}
        progress={done / ARRIVAL_IDS.length}
      />
    );
  return null;
}
