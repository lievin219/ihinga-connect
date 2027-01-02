import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import { Alert, Button, Card, DataView, Empty, Field, Page, StatusBadge, Tabs } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDate, formatNumber, todayIso } from "../../lib/format";
import { ArticleBody, TopicSelect } from "./AdvicePages";
import type { Article, Planting } from "./types";
import "./messages";

function HarvestForm({ planting, onDone }: { planting: Planting; onDone: () => void }) {
  const { t } = useI18n();
  const [kg, setKg] = useState("");
  const [date, setDate] = useState(todayIso());
  const action = useAction();
  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api(`/api/advice/plantings/${planting.id}`, {
      method: "PATCH", body: { status: "harvested", harvestedOn: date, harvestQuantityKg: kg },
    }), { success: t("feedback.saved") });
    if (result) onDone();
  }
  return (
    <form className="form" onSubmit={submit}>
      <div className="filters">
        <Field label={t("advice.harvestKg")}>
          {(id) => <input id={id} type="number" min="0.001" step="0.001" inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} required />}
        </Field>
        <Field label={t("advice.harvestedOn")}>
          {(id) => <input id={id} type="date" min={planting.plantedOn} max={todayIso()} value={date} onChange={(e) => setDate(e.target.value)} required />}
        </Field>
      </div>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
    </form>
  );
}

function PlantingCard({ planting, onChange }: { planting: Planting; onChange: () => void }) {
  const { t, language } = useI18n();
  const [harvesting, setHarvesting] = useState(false);
  const action = useAction();

  async function fail() {
    const result = await action.run(() => api(`/api/advice/plantings/${planting.id}`, { method: "PATCH", body: { status: "failed" } }), { success: t("feedback.saved") });
    if (result) onChange();
  }

  return (
    <Card title={<>{planting.cropName} <StatusBadge status={planting.status} labelPrefix="advice.planting" /></>}>
      <p className="small">
        {t("advice.plantedSummary", { date: formatDate(planting.plantedOn, language) })}
        {planting.areaHectares && <> · {formatNumber(planting.areaHectares, language)} ha</>}
      </p>
      {planting.status === "harvested" && planting.harvestQuantityKg && (
        <p className="small">{t("advice.harvestSummary", { kg: formatNumber(planting.harvestQuantityKg, language), date: formatDate(planting.harvestedOn, language) })}</p>
      )}
      {planting.inputsUsed && <p className="muted small">{planting.inputsUsed}</p>}
      {action.error && <Alert kind="error">{action.error}</Alert>}
      {planting.status === "growing" && (harvesting ? <HarvestForm planting={planting} onDone={onChange} /> : (
        <div className="row">
          <Button variant="secondary" onClick={() => setHarvesting(true)}>{t("advice.markHarvested")}</Button>
          <Button variant="ghost" onClick={fail} disabled={action.pending}>{t("advice.markFailed")}</Button>
        </div>
      ))}
    </Card>
  );
}

function AddPlanting({ onDone }: { onDone: () => void }) {
  const { t, language } = useI18n();
  const empty = { cropName: "", plantedOn: todayIso(), areaHectares: "", inputsUsed: "", notes: "" };
  const [form, setForm] = useState(empty);
  const [tips, setTips] = useState<Array<{ dueOn: string; message: string }> | null>(null);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api<{ planting: Planting; upcomingTips: Array<{ dueOn: string; message: string }> }>("/api/advice/plantings", {
      method: "POST",
      body: {
        cropName: form.cropName.trim(),
        plantedOn: form.plantedOn,
        areaHectares: form.areaHectares || undefined,
        inputsUsed: form.inputsUsed.trim() || undefined,
        notes: form.notes.trim() || undefined,
      },
    }));
    if (result) {
      setTips(result.upcomingTips);
      setForm(empty);
      onDone();
    }
  }

  return (
    <Card title={t("advice.addPlanting")}>
      <form className="form" onSubmit={submit}>
        <div className="filters">
          <Field label={t("market.field.crop")}>
            {(id) => <input id={id} value={form.cropName} onChange={(e) => setForm({ ...form, cropName: e.target.value })} required maxLength={100} />}
          </Field>
          <Field label={t("advice.plantedOn")}>
            {(id) => <input id={id} type="date" max={todayIso()} value={form.plantedOn} onChange={(e) => setForm({ ...form, plantedOn: e.target.value })} required />}
          </Field>
          <Field label={t("advice.area")}>
            {(id) => <input id={id} type="number" min="0.001" step="0.001" inputMode="decimal" value={form.areaHectares} onChange={(e) => setForm({ ...form, areaHectares: e.target.value })} />}
          </Field>
        </div>
        <Field label={t("advice.inputsUsed")}>
          {(id) => <input id={id} value={form.inputsUsed} onChange={(e) => setForm({ ...form, inputsUsed: e.target.value })} maxLength={500} />}
        </Field>
        <Field label={t("advice.notes")}>
          {(id) => <textarea id={id} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={1000} />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
      </form>
      {tips && (
        <div className="stack">
          <h3>{t("advice.upcomingTips")}</h3>
          {tips.length === 0 ? <p className="muted small">{t("advice.noTips")}</p> : (
            <ul className="timeline">
              {tips.map((tip) => <li key={tip.dueOn + tip.message}><strong>{formatDate(tip.dueOn, language)}</strong><br />{tip.message}</li>)}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}

export function PlantingsPage() {
  const { t } = useI18n();
  const state = useApi<{ items: Planting[] }>("/api/advice/plantings/mine");
  return (
    <Page title={t("advice.plantings")}>
      <p className="muted">{t("advice.plantingsDescription")}</p>
      <AddPlanting onDone={state.reload} />
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty /> : (
          <div className="stack">{data.items.map((planting) => <PlantingCard key={planting.id} planting={planting} onChange={state.reload} />)}</div>
        )}
      </DataView>
    </Page>
  );
}

function ArticleForm({ article, onSaved }: { article?: Article; onSaved: () => void }) {
  const { t, language } = useI18n();
  const [form, setForm] = useState({
    title: article?.title ?? "",
    body: article?.body ?? "",
    topic: article?.topic ?? "planting",
    crop: article?.crop ?? "",
    language: article?.language ?? language,
    keywords: article?.keywords.join(", ") ?? "",
  });
  const [saved, setSaved] = useState(false);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const body = {
      title: form.title.trim(),
      body: form.body.trim(),
      topic: form.topic,
      crop: form.crop.trim() || (article ? null : undefined),
      language: form.language,
      keywords: form.keywords.split(",").map((word) => word.trim()).filter(Boolean),
    };
    const result = await action.run(() => api(article ? `/api/advice/articles/${article.id}` : "/api/advice/articles", {
      method: article ? "PATCH" : "POST", body,
    }));
    if (result) {
      setSaved(true);
      if (!article) setForm({ ...form, title: "", body: "", crop: "", keywords: "" });
      onSaved();
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <Field label={t("advice.articleTitle")}>
        {(id) => <input id={id} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={3} maxLength={200} />}
      </Field>
      <div className="filters">
        <Field label={t("advice.topic")}>
          {(id) => <TopicSelect id={id} value={form.topic} onChange={(topic) => setForm({ ...form, topic: topic as Article["topic"] })} allowAny={false} />}
        </Field>
        <Field label={t("advice.crop")}>
          {(id) => <input id={id} value={form.crop} onChange={(e) => setForm({ ...form, crop: e.target.value })} maxLength={100} />}
        </Field>
        <Field label={t("advice.language")}>
          {(id) => (
            <select id={id} value={form.language} onChange={(e) => setForm({ ...form, language: e.target.value as "rw" | "en" })}>
              <option value="rw">{t("language.rw")}</option>
              <option value="en">{t("language.en")}</option>
            </select>
          )}
        </Field>
      </div>
      <Field label={t("advice.body")}>
        {(id) => <textarea id={id} rows={10} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} required minLength={10} maxLength={10000} />}
      </Field>
      <Field label={t("advice.keywords")}>
        {(id) => <input id={id} value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })} />}
      </Field>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      {saved && <Alert kind="success">{t("advice.saved")}</Alert>}
      <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
    </form>
  );
}

function Drafts() {
  const { t } = useI18n();
  const state = useApi<{ items: Article[] }>("/api/advice/articles/drafts");
  const [editing, setEditing] = useState<string | null>(null);
  const action = useAction();
  const [published, setPublished] = useState(false);

  async function publish(article: Article) {
    setPublished(false);
    const result = await action.run(() => api(`/api/advice/articles/${article.id}/publish`, { method: "POST" }));
    if (result) {
      setPublished(true);
      state.reload();
    }
  }

  return (
    <div className="stack">
      <Card title={t("advice.newArticle")}><ArticleForm onSaved={state.reload} /></Card>
      <h2>{t("advice.drafts")}</h2>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      {published && <Alert kind="success">{t("advice.published")}</Alert>}
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty /> : data.items.map((article) => (
          <Card key={article.id} title={article.title}>
            <p className="muted small">{t(`advice.topic.${article.topic}`)} · {t(`language.${article.language}`)}{article.crop && <> · {article.crop}</>}</p>
            {editing === article.id ? <ArticleForm article={article} onSaved={() => { setEditing(null); state.reload(); }} /> : (
              <>
                <ArticleBody text={article.body ?? ""} />
                <div className="row">
                  <Button onClick={() => publish(article)} disabled={action.pending}>{t("advice.publish")}</Button>
                  <Button variant="ghost" onClick={() => setEditing(article.id)}>{t("action.edit")}</Button>
                </div>
              </>
            )}
          </Card>
        ))}
      </DataView>
    </div>
  );
}

interface Tip {
  id: string;
  cropName: string;
  daysAfterPlanting: number;
  messageRw: string;
  messageEn: string;
  isActive: boolean;
}

function Tips() {
  const { t, language } = useI18n();
  const state = useApi<{ items: Tip[] }>("/api/advice/tips");
  const empty = { cropName: "", daysAfterPlanting: "", messageRw: "", messageEn: "" };
  const [form, setForm] = useState(empty);
  const [saved, setSaved] = useState(false);
  const action = useAction();

  async function add(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const result = await action.run(() => api("/api/advice/tips", {
      method: "POST",
      body: {
        cropName: form.cropName.trim(),
        daysAfterPlanting: Number(form.daysAfterPlanting),
        messageRw: form.messageRw.trim(),
        messageEn: form.messageEn.trim(),
      },
    }));
    if (result) {
      setForm({ ...empty, cropName: form.cropName });
      setSaved(true);
      state.reload();
    }
  }

  async function toggle(tip: Tip) {
    const done = await action.run(() => api(`/api/advice/tips/${tip.id}`, { method: "PATCH", body: { isActive: !tip.isActive } }).then(() => true), { success: t("feedback.saved") });
    if (done) state.reload();
  }

  return (
    <div className="stack">
      <Card title={t("advice.addTip")}>
        <form className="form" onSubmit={add}>
          <div className="filters">
            <Field label={t("market.field.crop")}>
              {(id) => <input id={id} value={form.cropName} onChange={(e) => setForm({ ...form, cropName: e.target.value })} required maxLength={100} />}
            </Field>
            <Field label={t("advice.daysAfter")}>
              {(id) => <input id={id} type="number" min="0" max="365" step="1" value={form.daysAfterPlanting} onChange={(e) => setForm({ ...form, daysAfterPlanting: e.target.value })} required />}
            </Field>
          </div>
          <Field label={t("advice.messageRw")}>
            {(id) => <textarea id={id} value={form.messageRw} onChange={(e) => setForm({ ...form, messageRw: e.target.value })} required minLength={5} maxLength={300} />}
          </Field>
          <Field label={t("advice.messageEn")}>
            {(id) => <textarea id={id} value={form.messageEn} onChange={(e) => setForm({ ...form, messageEn: e.target.value })} required minLength={5} maxLength={300} />}
          </Field>
          {action.error && <Alert kind="error">{action.error}</Alert>}
          {saved && <Alert kind="success">{t("advice.tipSaved")}</Alert>}
          <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
        </form>
      </Card>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty /> : data.items.map((tip) => (
          <Card key={tip.id} title={<>{tip.cropName} · {t("advice.tipDay", { days: tip.daysAfterPlanting })} {!tip.isActive && <span className="badge badge-cancelled">{t("advice.off")}</span>}</>}>
            <p className="small">{language === "en" ? tip.messageEn : tip.messageRw}</p>
            <Button variant="ghost" onClick={() => toggle(tip)} disabled={action.pending}>{tip.isActive ? t("advice.disable") : t("advice.enable")}</Button>
          </Card>
        ))}
      </DataView>
    </div>
  );
}

export function ManageAdvicePage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"articles" | "tips">("articles");
  return (
    <Page title={t("advice.manageTitle")}>
      <Tabs value={tab} onChange={setTab} options={[
        { value: "articles", label: t("advice.drafts") },
        { value: "tips", label: t("advice.tips") },
      ]} />
      {tab === "articles" ? <Drafts /> : <Tips />}
    </Page>
  );
}
