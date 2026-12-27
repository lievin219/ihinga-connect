import { useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Card, DataView, Empty, Field, KeyValue, Page, Tabs } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDate, formatNumber, formatRwf } from "../../lib/format";
import "./messages";

export interface SeasonSummary {
  season: string;
  plantings: number;
  hectares: number;
  harvestKg: number;
  inputSpendRwf: number;
  salesRwf: number;
  questions: number;
  salesChangeRwf: number | null;
}

export interface FarmSummary {
  currentSeason: string;
  seasons: SeasonSummary[];
  whatWorked: Array<{ cropName: string; bestYieldKgPerHectare: number; season: string; plantingId: string }>;
  alerts: Array<{ type: string; subject: string | null; date: string }>;
}

export interface FarmEvent {
  type: "planted" | "harvested" | "bought_input" | "asked_question" | "listed_harvest" | "delivered_sale" | "got_paid";
  date: string;
  cropName?: string | null;
  productName?: string;
  areaHectares?: string | null;
  quantityKg?: string | null;
  quantity?: string | number;
  unit?: string;
  unitPriceRwf?: string | number | null;
  amountRwf?: string | number;
  status?: string;
  plantingId?: string;
  inputGroupOrderId?: string;
  questionId?: string;
  listingId?: string;
  groupOrderId?: string | null;
  payoutId?: string;
}

function eventLink(event: FarmEvent) {
  switch (event.type) {
    case "planted":
    case "harvested": return "/advice/plantings";
    case "bought_input": return `/inputs/group-orders/${event.inputGroupOrderId}`;
    case "asked_question": return `/advice/questions/${event.questionId}`;
    case "listed_harvest": return `/market/listings/${event.listingId}`;
    case "delivered_sale": return `/orders/${event.groupOrderId}`;
    case "got_paid": return "/payments";
  }
}

function EventRow({ event }: { event: FarmEvent }) {
  const { t, language } = useI18n();
  const crop = event.cropName || t("farm.aCrop");
  let detail: string | null = null;
  if (event.type === "planted" && event.areaHectares) detail = `${formatNumber(event.areaHectares, language)} ha`;
  if (event.type === "harvested" && event.quantityKg) detail = `${formatNumber(event.quantityKg, language)} kg`;
  if (event.type === "bought_input") detail = `${formatNumber(event.quantity, language)} ${event.unit ?? ""}`.trim();
  if (event.type === "delivered_sale") detail = `${formatNumber(event.quantity, language)} ${event.unit ?? ""}`.trim();
  if (event.type === "got_paid") detail = formatRwf(event.amountRwf, language);
  return (
    <li className="timeline-item">
      <span className="muted small">{formatDate(event.date, language)}</span>
      <Link to={eventLink(event)}>{t(`farm.event.${event.type}`, { crop, product: event.productName ?? "" })}</Link>
      {detail && <span className="small"> · {detail}</span>}
    </li>
  );
}

function Change({ value }: { value: number | null }) {
  const { t, language } = useI18n();
  if (value === null) return null;
  if (value === 0) return <p className="muted small">{t("farm.salesSame")}</p>;
  const amount = formatRwf(Math.abs(value), language);
  return <p className={value > 0 ? "small success-text" : "small error-text"}>{t(value > 0 ? "farm.salesUp" : "farm.salesDown", { amount })}</p>;
}

function SummaryView({ summary }: { summary: FarmSummary }) {
  const { t, language } = useI18n();
  return (
    <>
      {summary.alerts.length > 0 && (
        <Card title={t("farm.alerts")}>
          {summary.alerts.map((alert) => (
            <Alert key={`${alert.type}-${alert.subject}-${alert.date}`} kind="warning">
              {t(`farm.alert.${alert.type}`, { subject: alert.subject ?? "" })} ({formatDate(alert.date, language)})
            </Alert>
          ))}
        </Card>
      )}
      {summary.seasons.length === 0 ? <Empty>{t("farm.noSeasons")}</Empty> : summary.seasons.map((season) => (
        <Card key={season.season} title={season.season}>
          <KeyValue items={[
            [t("farm.plantings"), formatNumber(season.plantings, language)],
            season.hectares > 0 && [t("farm.hectares"), `${formatNumber(season.hectares, language)} ha`],
            season.harvestKg > 0 && [t("farm.harvestKg"), `${formatNumber(season.harvestKg, language)} kg`],
            [t("farm.inputSpend"), formatRwf(season.inputSpendRwf, language)],
            [t("farm.sales"), formatRwf(season.salesRwf, language)],
            season.questions > 0 && [t("farm.questions"), formatNumber(season.questions, language)],
          ]} />
          <Change value={season.salesChangeRwf} />
        </Card>
      ))}
      {summary.whatWorked.length > 0 && (
        <Card title={t("farm.whatWorked")}>
          <ul className="plain-list">
            {summary.whatWorked.map((crop) => (
              <li key={crop.plantingId}>
                {t("farm.bestYield", { crop: crop.cropName, kg: formatNumber(crop.bestYieldKgPerHectare, language), season: crop.season })}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

function TimelineView({ seasons }: { seasons: string[] }) {
  const { t } = useI18n();
  const [season, setSeason] = useState("");
  const timeline = useApi<{ events: FarmEvent[] }>("/api/farmers/me/timeline", season ? { season } : undefined);
  return (
    <>
      <Field label={t("farm.season")}>
        {(id) => (
          <select id={id} value={season} onChange={(e) => setSeason(e.target.value)}>
            <option value="">{t("farm.allSeasons")}</option>
            {seasons.map((label) => <option key={label} value={label}>{label}</option>)}
          </select>
        )}
      </Field>
      <DataView state={timeline}>
        {({ events }) => events.length === 0 ? <Empty>{t("farm.noEvents")}</Empty> : (
          <ol className="timeline">
            {[...events].reverse().map((event, index) => <EventRow key={`${event.type}-${event.date}-${index}`} event={event} />)}
          </ol>
        )}
      </DataView>
    </>
  );
}

export function FarmPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"summary" | "timeline">("summary");
  const summary = useApi<FarmSummary>("/api/farmers/me/summary");
  return (
    <Page title={t("farm.title")}>
      <DataView state={summary}>
        {(data) => (
          <>
            <p className="muted">{t("farm.currentSeason", { season: data.currentSeason })}</p>
            <Tabs value={tab} onChange={setTab} options={[
              { value: "summary", label: t("farm.summary") },
              { value: "timeline", label: t("farm.timeline") },
            ]} />
            {tab === "summary" ? <SummaryView summary={data} /> : <TimelineView seasons={data.seasons.map((s) => s.season)} />}
          </>
        )}
      </DataView>
    </Page>
  );
}
