import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Photo, PhotoInput } from "../../components/PhotoInput";
import { Alert, Button, Card, DataView, Empty, Field, Page, StatusBadge } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { registerMessages, useI18n } from "../../i18n";
import { formatDate, formatDateTime } from "../../lib/format";
import type { ApiState } from "../../hooks/useApi";
import "../market/messages";
import "../admin/messages";

registerMessages({
  en: {
    "pests.title": "Pest and disease warnings",
    "pests.description": "Problems confirmed near you, and a way to report what you see.",
    "pests.none": "No warnings in the last 60 days.",
    "pests.kind.pest": "Pest",
    "pests.kind.disease": "Disease",
    "pests.kind.other": "Other problem",
    "pests.warning": "{kind} on {crop}",
    "pests.alerted": "{count} farmers warned by SMS",
    "pests.report": "Report a problem in your field",
    "pests.reportHint": "Agronomists check reports. If confirmed, farmers growing this crop in your district are warned by SMS.",
    "pests.kind": "What is it?",
    "pests.whatYouSee": "What do you see?",
    "pests.whatYouSeeHint": "For example: holes in the leaves and small green worms inside the maize.",
    "pests.send": "Send report",
    "pests.sent": "Thank you. An agronomist will check your report.",
    "pests.mine": "My reports",
    "pests.status.new": "Waiting for an agronomist",
    "pests.status.confirmed": "Confirmed",
    "pests.status.dismissed": "Checked",
    "pests.queue": "Pest reports",
    "pests.queueDescription": "Farmers' pest and disease reports to confirm.",
    "pests.similar": "{count} reports of {crop} in {district} within 14 days",
    "pests.advice": "Advice sent to farmers by SMS",
    "pests.adviceHint": "{count}/300 characters. Say what it is and what to do.",
    "pests.confirm": "Confirm and warn farmers",
    "pests.dismiss": "Not a pest or disease",
    "pests.note": "Note to the farmer (optional)",
    "pests.confirmed": "Confirmed. {count} farmers were warned.",
    "pests.reportedBy": "{name} · {date} · by {channel}",
    "pests.link": "Pest and disease warnings",
  },
  rw: {
    "pests.title": "Iburira ku dukoko n'indwara",
    "pests.description": "Ibibazo byemejwe hafi yawe, n'uburyo bwo gutanga raporo y'ibyo ubona.",
    "pests.none": "Nta buriro mu minsi 60 ishize.",
    "pests.kind.pest": "Udukoko",
    "pests.kind.disease": "Indwara",
    "pests.kind.other": "Ikindi kibazo",
    "pests.warning": "{kind} kuri {crop}",
    "pests.alerted": "Abahinzi {count} baburiwe kuri SMS",
    "pests.report": "Tanga raporo y'ikibazo mu murima wawe",
    "pests.reportHint": "Abahanga mu buhinzi basuzuma raporo. Nibyemezwa, abahinzi bahinga iki gihingwa mu karere kawe baburirwa kuri SMS.",
    "pests.kind": "Ni iki?",
    "pests.whatYouSee": "Ubona iki?",
    "pests.whatYouSeeHint": "Urugero: imyobo mu mababi n'inyo ntoya z'icyatsi mu bigori.",
    "pests.send": "Ohereza raporo",
    "pests.sent": "Murakoze. Umuhanga mu buhinzi azasuzuma raporo yawe.",
    "pests.mine": "Raporo zanjye",
    "pests.status.new": "Itegereje umuhanga",
    "pests.status.confirmed": "Byemejwe",
    "pests.status.dismissed": "Yasuzumwe",
    "pests.queue": "Raporo z'udukoko",
    "pests.queueDescription": "Raporo z'abahinzi ku dukoko n'indwara zo kwemeza.",
    "pests.similar": "Raporo {count} za {crop} mu karere ka {district} mu minsi 14",
    "pests.advice": "Inama yoherezwa abahinzi kuri SMS",
    "pests.adviceHint": "Inyuguti {count}/300. Vuga icyo ari cyo n'icyo gukora.",
    "pests.confirm": "Emeza kandi uburire abahinzi",
    "pests.dismiss": "Si udukoko cyangwa indwara",
    "pests.note": "Ubutumwa ku muhinzi (si ngombwa)",
    "pests.confirmed": "Byemejwe. Abahinzi {count} baburiwe.",
    "pests.reportedBy": "{name} · {date} · kuri {channel}",
    "pests.link": "Iburira ku dukoko n'indwara",
  },
});

type Kind = "pest" | "disease" | "other";

interface PestAlert { id: string; cropName: string; kind: Kind; district: string; advice: string; farmersAlerted: number; createdAt: string }

interface PestReport {
  id: string;
  cropName: string;
  kind: Kind;
  description: string;
  district: string;
  channel: "web" | "sms";
  photoUrl?: string | null;
  status: "new" | "confirmed" | "dismissed";
  reviewNote: string | null;
  reporter?: { id: string; fullName: string };
  similarReports?: number;
  createdAt: string;
}

const KINDS: Kind[] = ["pest", "disease", "other"];
const REPORTERS = ["farmer", "agronomist", "government_agent"] as const;

function ReportForm({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const empty = { cropName: "", kind: "pest" as Kind, description: "" };
  const [form, setForm] = useState(empty);
  const [sent, setSent] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSent(false);
    const result = await action.run(() => api("/api/advice/pests", {
      method: "POST", body: { cropName: form.cropName.trim(), kind: form.kind, description: form.description.trim(), photoUrl: photoUrl ?? undefined },
    }));
    if (result) {
      setForm(empty);
      setPhotoUrl(null);
      setSent(true);
      onDone();
    }
  }

  return (
    <Card title={t("pests.report")}>
      <p className="muted small">{t("pests.reportHint")}</p>
      <form className="form" onSubmit={submit}>
        <Field label={t("market.field.crop")}>
          {(id) => <input id={id} value={form.cropName} onChange={(e) => setForm({ ...form, cropName: e.target.value })} maxLength={100} required />}
        </Field>
        <Field label={t("pests.kind")}>
          {(id) => (
            <select id={id} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Kind })}>
              {KINDS.map((kind) => <option key={kind} value={kind}>{t(`pests.kind.${kind}`)}</option>)}
            </select>
          )}
        </Field>
        <Field label={t("pests.whatYouSee")} hint={t("pests.whatYouSeeHint")}>
          {(id) => <textarea id={id} rows={3} minLength={5} maxLength={1000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />}
        </Field>
        <PhotoInput value={photoUrl} onChange={setPhotoUrl} onBusyChange={setUploading} />
        {action.error && <Alert kind="error">{action.error}</Alert>}
        {sent && <Alert kind="success">{t("pests.sent")}</Alert>}
        <Button type="submit" pending={action.pending} disabled={uploading}>{t("pests.send")}</Button>
      </form>
    </Card>
  );
}

function MyReports({ state }: { state: ApiState<{ items: PestReport[] }> }) {
  const { t, language } = useI18n();
  if (!state.data || state.data.items.length === 0) return null;
  return (
    <section className="stack">
      <h2>{t("pests.mine")}</h2>
      {state.data.items.map((report) => (
        <Card key={report.id} title={<>{t("pests.warning", { kind: t(`pests.kind.${report.kind}`), crop: report.cropName })} <StatusBadge status={report.status} labelPrefix="pests.status" /></>}>
          <p className="muted small">{formatDate(report.createdAt, language)}</p>
          <p>{report.description}</p>
          {report.photoUrl && <Photo url={report.photoUrl} />}
          {report.reviewNote && <p className="small">{report.reviewNote}</p>}
        </Card>
      ))}
    </section>
  );
}

export function PestAlertsPage() {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const [district, setDistrict] = useState(user?.district ?? "");
  const state = useApi<{ items: PestAlert[] }>("/api/advice/pests/alerts", { district: district || undefined });
  const mine = useApi<{ items: PestReport[] }>(user ? "/api/advice/pests/mine" : null);
  const canReport = user && (REPORTERS as readonly string[]).includes(user.role);

  return (
    <Page title={t("pests.title")}>
      <div className="filters">
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={district} onChange={setDistrict} allowAny />}
        </Field>
      </div>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("pests.none")}</Empty> : (
          <div className="stack">
            {data.items.map((alert) => (
              <Card key={alert.id} title={t("pests.warning", { kind: t(`pests.kind.${alert.kind}`), crop: alert.cropName })}>
                <p className="muted small">{alert.district} · {formatDate(alert.createdAt, language)}</p>
                <Alert kind="warning">{alert.advice}</Alert>
                <p className="muted small">{t("pests.alerted", { count: alert.farmersAlerted })}</p>
              </Card>
            ))}
          </div>
        )}
      </DataView>
      {canReport && <ReportForm onDone={mine.reload} />}
      {user && <MyReports state={mine} />}
    </Page>
  );
}

function ReviewForm({ report, onDone }: { report: PestReport; onDone: () => void }) {
  const { t } = useI18n();
  const [advice, setAdvice] = useState("");
  const [note, setNote] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const action = useAction();

  async function decide(decision: "confirmed" | "dismissed", event?: FormEvent) {
    event?.preventDefault();
    const body = decision === "confirmed"
      ? { decision, advice: advice.trim(), note: note.trim() || undefined }
      : { decision, note: note.trim() || undefined };
    const saved = await action.run(() => api<{ alert: PestAlert | null }>(`/api/advice/pests/${report.id}/review`, { method: "POST", body }), { success: t("feedback.saved") });
    if (saved) {
      if (saved.alert) setResult(t("pests.confirmed", { count: saved.alert.farmersAlerted }));
      onDone();
    }
  }

  if (result) return <Alert kind="success">{result}</Alert>;
  return (
    <form className="form" onSubmit={(event) => decide("confirmed", event)}>
      <Field label={t("pests.advice")} hint={t("pests.adviceHint", { count: advice.length })}>
        {(id) => <textarea id={id} rows={3} minLength={5} maxLength={300} value={advice} onChange={(e) => setAdvice(e.target.value)} required />}
      </Field>
      <Field label={t("pests.note")}>
        {(id) => <input id={id} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />}
      </Field>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <div className="row">
        <Button type="submit" pending={action.pending}>{t("pests.confirm")}</Button>
        <Button type="button" variant="ghost" disabled={action.pending} onClick={() => decide("dismissed")}>{t("pests.dismiss")}</Button>
      </div>
    </form>
  );
}

export function PestQueuePage() {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const [status, setStatus] = useState("new");
  const [district, setDistrict] = useState(user?.role === "admin" ? "" : user?.district ?? "");
  const state = useApi<{ items: PestReport[] }>("/api/advice/pests/queue", { status, district: district || undefined, limit: 50 });
  return (
    <Page title={t("pests.queue")} actions={<Link className="button button-secondary" to="/advice/pests">{t("pests.link")}</Link>}>
      <div className="filters">
        <Field label={t("field.status")}>
          {(id) => (
            <select id={id} value={status} onChange={(e) => setStatus(e.target.value)}>
              {["new", "confirmed", "dismissed"].map((s) => <option key={s} value={s}>{t(`pests.status.${s}`)}</option>)}
            </select>
          )}
        </Field>
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={district} onChange={setDistrict} allowAny />}
        </Field>
      </div>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("admin.nothingWaiting")}</Empty> : (
          <div className="stack">
            {data.items.map((report) => (
              <Card key={report.id} title={t("pests.warning", { kind: t(`pests.kind.${report.kind}`), crop: report.cropName })}>
                <p className="muted small">
                  {t("pests.reportedBy", { name: report.reporter?.fullName ?? "", date: formatDateTime(report.createdAt, language), channel: report.channel.toUpperCase() })}
                </p>
                <p>{report.description}</p>
                {report.photoUrl && <Photo url={report.photoUrl} />}
                {report.similarReports !== undefined && report.similarReports > 1 && (
                  <Alert kind="warning">{t("pests.similar", { count: report.similarReports, crop: report.cropName, district: report.district })}</Alert>
                )}
                {report.reviewNote && <p className="small">{report.reviewNote}</p>}
                {report.status === "new" && <ReviewForm report={report} onDone={state.reload} />}
              </Card>
            ))}
          </div>
        )}
      </DataView>
    </Page>
  );
}
