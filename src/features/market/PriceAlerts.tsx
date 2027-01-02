import { useState, type FormEvent } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Card, DataView, Empty, Field, Page } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { registerMessages, useI18n } from "../../i18n";
import { formatDateTime, formatRwf } from "../../lib/format";
import "./messages";

registerMessages({
  en: {
    "alerts.title": "Price alerts",
    "alerts.description": "Get an SMS when a crop's price reaches the price you want.",
    "alerts.new": "New price alert",
    "alerts.direction": "Text me when the price",
    "alerts.above": "rises to",
    "alerts.below": "falls to",
    "alerts.target": "Price per kg (RWF)",
    "alerts.anyDistrict": "Anywhere in Rwanda",
    "alerts.add": "Create alert",
    "alerts.none": "No price alerts yet.",
    "alerts.summary.above": "When {crop} rises to {price}/kg",
    "alerts.summary.below": "When {crop} falls to {price}/kg",
    "alerts.where": "In {district}",
    "alerts.everywhere": "Anywhere",
    "alerts.last": "Last alert: {price}/kg on {date}",
    "alerts.off": "Off",
    "alerts.turnOff": "Turn off",
    "alerts.turnOn": "Turn on",
    "alerts.howItWorks": "We check official market prices and, for falling prices, new harvest listings. You get at most one SMS a day per alert. On a basic phone, send MENYESHA <crop> <price> by SMS.",
    "alerts.link": "Set a price alert",
  },
  rw: {
    "alerts.title": "Ubutumwa bw'ibiciro",
    "alerts.description": "Bona SMS igiciro cy'igihingwa kigeze ku cyo wifuza.",
    "alerts.new": "Ubutumwa bushya bw'igiciro",
    "alerts.direction": "Unyandikire igiciro",
    "alerts.above": "kizamutse kigera kuri",
    "alerts.below": "kimanutse kigera kuri",
    "alerts.target": "Igiciro ku kilo (RWF)",
    "alerts.anyDistrict": "Ahantu hose mu Rwanda",
    "alerts.add": "Shyiraho",
    "alerts.none": "Nta butumwa bw'ibiciro burashyirwaho.",
    "alerts.summary.above": "{crop} nizamuka ikagera kuri {price}/kg",
    "alerts.summary.below": "{crop} nimanuka ikagera kuri {price}/kg",
    "alerts.where": "Mu karere ka {district}",
    "alerts.everywhere": "Ahantu hose",
    "alerts.last": "Ubutumwa buheruka: {price}/kg ku wa {date}",
    "alerts.off": "Byahagaritswe",
    "alerts.turnOff": "Hagarika",
    "alerts.turnOn": "Ongera ufungure",
    "alerts.howItWorks": "Turebera ku biciro byemewe by'isoko, n'amatangazo mashya iyo igiciro kimanuka. Ubona SMS imwe gusa ku munsi kuri buri butumwa. Kuri telefoni isanzwe, ohereza MENYESHA <igihingwa> <igiciro> kuri SMS.",
    "alerts.link": "Shyiraho ubutumwa bw'igiciro",
  },
});

interface PriceAlert {
  id: string;
  cropName: string;
  district: string | null;
  direction: "above" | "below";
  targetPricePerKgRwf: string;
  isActive: boolean;
  lastTriggeredAt: string | null;
  lastTriggeredPriceRwf: string | null;
}

function NewAlert({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  // Farmers usually wait for a good selling price; buyers for a low buying price.
  const empty = { cropName: "", district: user?.role === "farmer" ? user.district : "", direction: user?.role === "customer" ? "below" : "above", target: "" };
  const [form, setForm] = useState(empty);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api("/api/market/alerts", {
      method: "POST",
      body: { cropName: form.cropName.trim(), district: form.district || null, direction: form.direction, targetPricePerKgRwf: form.target },
    }), { success: t("feedback.saved") });
    if (result) {
      setForm({ ...empty, district: form.district, direction: form.direction });
      onDone();
    }
  }

  return (
    <Card title={t("alerts.new")}>
      <form className="form" onSubmit={submit}>
        <Field label={t("market.field.crop")}>
          {(id) => <input id={id} value={form.cropName} onChange={(e) => setForm({ ...form, cropName: e.target.value })} maxLength={100} required />}
        </Field>
        <Field label={t("alerts.direction")}>
          {(id) => (
            <select id={id} value={form.direction} onChange={(e) => setForm({ ...form, direction: e.target.value })}>
              <option value="above">{t("alerts.above")}</option>
              <option value="below">{t("alerts.below")}</option>
            </select>
          )}
        </Field>
        <Field label={t("alerts.target")}>
          {(id) => <input id={id} type="number" min="1" step="1" inputMode="numeric" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} required />}
        </Field>
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={form.district} onChange={(district) => setForm({ ...form, district })} allowAny anyLabel={t("alerts.anyDistrict")} />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <Button type="submit" pending={action.pending}>{t("alerts.add")}</Button>
      </form>
    </Card>
  );
}

function AlertCard({ alert, onChange }: { alert: PriceAlert; onChange: () => void }) {
  const { t, language } = useI18n();
  const action = useAction();
  const price = formatRwf(alert.targetPricePerKgRwf, language);

  async function toggle() {
    const result = await action.run(() => api(`/api/market/alerts/${alert.id}`, { method: "PATCH", body: { isActive: !alert.isActive } }), { success: t("feedback.saved") });
    if (result) onChange();
  }
  async function remove() {
    const done = await action.run(() => api(`/api/market/alerts/${alert.id}`, { method: "DELETE" }).then(() => true), { success: t("feedback.deleted") });
    if (done) onChange();
  }

  return (
    <Card title={<>
      {t(`alerts.summary.${alert.direction}`, { crop: alert.cropName, price })}
      {!alert.isActive && <> <span className="badge badge-cancelled">{t("alerts.off")}</span></>}
    </>}>
      <p className="small">{alert.district ? t("alerts.where", { district: alert.district }) : t("alerts.everywhere")}</p>
      {alert.lastTriggeredAt && alert.lastTriggeredPriceRwf && (
        <p className="muted small">{t("alerts.last", { price: formatRwf(alert.lastTriggeredPriceRwf, language), date: formatDateTime(alert.lastTriggeredAt, language) })}</p>
      )}
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <div className="row">
        <Button variant="secondary" onClick={toggle} disabled={action.pending}>{t(alert.isActive ? "alerts.turnOff" : "alerts.turnOn")}</Button>
        <Button variant="ghost" onClick={remove} disabled={action.pending}>{t("action.delete")}</Button>
      </div>
    </Card>
  );
}

export function PriceAlertsPage() {
  const { t } = useI18n();
  const state = useApi<{ items: PriceAlert[] }>("/api/market/alerts");
  return (
    <Page title={t("alerts.title")} back="/market/prices">
      <p className="muted small">{t("alerts.howItWorks")}</p>
      <NewAlert onDone={state.reload} />
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("alerts.none")}</Empty> : (
          <div className="stack">{data.items.map((alert) => <AlertCard key={alert.id} alert={alert} onChange={state.reload} />)}</div>
        )}
      </DataView>
    </Page>
  );
}
