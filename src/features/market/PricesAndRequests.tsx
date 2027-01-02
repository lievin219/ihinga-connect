import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Card, DataView, Empty, Field, Page, Tabs } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDate, formatNumber, formatRwf, todayIso } from "../../lib/format";
import type { ProduceRequest } from "./types";
import "./messages";

interface Prices {
  official: Array<{
    id: string; cropName: string; district: string; marketName: string | null;
    pricePerKgRwf: string; observedOn: string; source: string | null;
  }>;
  listings: Array<{
    cropName: string; listingCount: number; totalKg: string;
    minPricePerKgRwf: string; avgPricePerKgRwf: string; maxPricePerKgRwf: string;
  }>;
}

function RecordPriceForm({ onSaved }: { onSaved: () => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const empty = { cropName: "", district: user!.district, marketName: "", pricePerKgRwf: "", observedOn: todayIso(), source: "" };
  const [form, setForm] = useState(empty);
  const [saved, setSaved] = useState(false);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const result = await action.run(() => api("/api/market/prices", {
      method: "POST",
      body: {
        cropName: form.cropName.trim(),
        district: form.district,
        marketName: form.marketName.trim() || undefined,
        pricePerKgRwf: form.pricePerKgRwf,
        observedOn: form.observedOn,
        source: form.source.trim() || undefined,
      },
    }));
    if (result) {
      setForm({ ...empty, district: form.district, observedOn: form.observedOn });
      setSaved(true);
      onSaved();
    }
  }

  return (
    <Card title={t("market.recordPrice")}>
      <form className="form" onSubmit={submit}>
        <div className="filters">
          <Field label={t("market.field.crop")}>
            {(id) => <input id={id} value={form.cropName} onChange={(e) => setForm({ ...form, cropName: e.target.value })} required />}
          </Field>
          <Field label={t("field.district")}>
            {(id) => <DistrictSelect id={id} value={form.district} onChange={(district) => setForm({ ...form, district })} required />}
          </Field>
          <Field label={t("market.field.marketName")}>
            {(id) => <input id={id} value={form.marketName} onChange={(e) => setForm({ ...form, marketName: e.target.value })} />}
          </Field>
          <Field label={t("market.field.pricePerKg")}>
            {(id) => <input id={id} type="number" min="1" inputMode="numeric" value={form.pricePerKgRwf} onChange={(e) => setForm({ ...form, pricePerKgRwf: e.target.value })} required />}
          </Field>
          <Field label={t("market.field.observedOn")}>
            {(id) => <input id={id} type="date" value={form.observedOn} max={todayIso()} onChange={(e) => setForm({ ...form, observedOn: e.target.value })} required />}
          </Field>
          <Field label={t("market.field.source")}>
            {(id) => <input id={id} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />}
          </Field>
        </div>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        {saved && <Alert kind="success">{t("market.priceRecorded")}</Alert>}
        <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
      </form>
    </Card>
  );
}

export function PricesPage() {
  const { t, language } = useI18n();
  const { hasRole, user } = useAuth();
  const [draft, setDraft] = useState({ crop: "", district: "" });
  const [filters, setFilters] = useState(draft);
  const state = useApi<Prices>("/api/market/prices", filters);

  return (
    <Page title={t("market.pricesTitle")} actions={user && <Link className="button button-secondary" to="/market/alerts">{t("alerts.link")}</Link>}>
      <form className="filters" role="search" onSubmit={(e) => { e.preventDefault(); setFilters(draft); }}>
        <Field label={t("market.field.crop")}>
          {(id) => <input id={id} type="search" value={draft.crop} onChange={(e) => setDraft({ ...draft, crop: e.target.value })} />}
        </Field>
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={draft.district} onChange={(district) => setDraft({ ...draft, district })} allowAny />}
        </Field>
        <Button type="submit">{t("action.search")}</Button>
      </form>

      <DataView state={state}>
        {(data) => (
          <>
            <h2>{t("market.onIhinga")}</h2>
            {data.listings.length === 0 ? <Empty /> : (
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t("market.col.crop")}</th><th>{t("market.col.min")}</th><th>{t("market.col.avg")}</th>
                      <th>{t("market.col.max")}</th><th>{t("market.col.totalKg")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.listings.map((row) => (
                      <tr key={row.cropName}>
                        <td>{row.cropName}</td>
                        <td>{formatRwf(row.minPricePerKgRwf, language)}</td>
                        <td>{formatRwf(row.avgPricePerKgRwf, language)}</td>
                        <td>{formatRwf(row.maxPricePerKgRwf, language)}</td>
                        <td>{formatNumber(row.totalKg, language)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <h2>{t("market.official")}</h2>
            {data.official.length === 0 ? <Empty /> : (
              <div className="table-scroll">
                <table className="table">
                  <thead>
                    <tr>
                      <th>{t("market.col.crop")}</th><th>{t("market.col.market")}</th>
                      <th>{t("market.col.price")}</th><th>{t("market.col.date")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.official.map((row) => (
                      <tr key={row.id}>
                        <td>{row.cropName}</td>
                        <td>{[row.marketName, row.district].filter(Boolean).join(", ")}</td>
                        <td>{formatRwf(row.pricePerKgRwf, language)}</td>
                        <td>{formatDate(row.observedOn, language)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </DataView>

      {hasRole("admin", "government", "government_agent") && <RecordPriceForm onSaved={state.reload} />}
    </Page>
  );
}

function RequestCard({ request, onClose }: { request: ProduceRequest; onClose?: () => void }) {
  const { t, language } = useI18n();
  return (
    <Card
      title={<>{request.cropName} {!request.isOpen && <span className="badge badge-cancelled">{t("market.closed")}</span>}</>}
      footer={onClose && request.isOpen && <Button variant="ghost" onClick={onClose}>{t("market.closeRequest")}</Button>}
    >
      <p className="price">{t("market.wants", { quantity: formatNumber(request.quantityKg, language) })}</p>
      <p className="small">
        {request.maxPricePerKgRwf && <>{t("market.upTo", { price: formatRwf(request.maxPricePerKgRwf, language) })} · </>}
        {request.district}
        {request.neededBy && <> · {t("market.neededBy", { date: formatDate(request.neededBy, language) })}</>}
      </p>
      {request.notes && <p className="muted small">{request.notes}</p>}
      <p className="muted small">{request.buyer.fullName}</p>
    </Card>
  );
}

function NewRequestForm({ onSaved }: { onSaved: () => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const empty = { cropName: "", quantityKg: "", maxPricePerKgRwf: "", district: user!.district, neededBy: "", notes: "" };
  const [form, setForm] = useState(empty);
  const [saved, setSaved] = useState(false);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const result = await action.run(() => api("/api/market/requests", {
      method: "POST",
      body: {
        cropName: form.cropName.trim(),
        quantityKg: form.quantityKg,
        maxPricePerKgRwf: form.maxPricePerKgRwf || undefined,
        district: form.district,
        neededBy: form.neededBy || undefined,
        notes: form.notes.trim() || undefined,
      },
    }));
    if (result) {
      setForm(empty);
      setSaved(true);
      onSaved();
    }
  }

  return (
    <Card title={t("market.newRequest")}>
      <p className="muted small">{t("market.matchingNote")}</p>
      <form className="form" onSubmit={submit}>
        <div className="filters">
          <Field label={t("market.field.crop")}>
            {(id) => <input id={id} value={form.cropName} onChange={(e) => setForm({ ...form, cropName: e.target.value })} required maxLength={100} />}
          </Field>
          <Field label={t("market.field.quantityKg")}>
            {(id) => <input id={id} type="number" min="0.001" step="0.001" inputMode="decimal" value={form.quantityKg} onChange={(e) => setForm({ ...form, quantityKg: e.target.value })} required />}
          </Field>
          <Field label={t("market.field.maxPricePerKg")}>
            {(id) => <input id={id} type="number" min="1" inputMode="numeric" value={form.maxPricePerKgRwf} onChange={(e) => setForm({ ...form, maxPricePerKgRwf: e.target.value })} />}
          </Field>
          <Field label={t("field.district")}>
            {(id) => <DistrictSelect id={id} value={form.district} onChange={(district) => setForm({ ...form, district })} required />}
          </Field>
          <Field label={t("market.field.neededBy")}>
            {(id) => <input id={id} type="date" min={todayIso()} value={form.neededBy} onChange={(e) => setForm({ ...form, neededBy: e.target.value })} />}
          </Field>
        </div>
        <Field label={t("market.field.notes")}>
          {(id) => <textarea id={id} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} maxLength={500} />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        {saved && <Alert kind="success">{t("market.requestPosted")}</Alert>}
        <Button type="submit" pending={action.pending}>{t("action.submit")}</Button>
      </form>
    </Card>
  );
}

function MyRequests() {
  const { t } = useI18n();
  const state = useApi<{ items: ProduceRequest[] }>("/api/market/requests/mine");
  const action = useAction();

  async function close(request: ProduceRequest) {
    const done = await action.run(() => api(`/api/market/requests/${request.id}`, { method: "DELETE" }).then(() => true), { success: t("feedback.deleted") });
    if (done) state.reload();
  }

  return (
    <div className="stack">
      <NewRequestForm onSaved={state.reload} />
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty /> : data.items.map((request) => (
          <RequestCard key={request.id} request={request} onClose={() => close(request)} />
        ))}
      </DataView>
    </div>
  );
}

function OpenRequests() {
  const { t } = useI18n();
  const [draft, setDraft] = useState({ crop: "", district: "" });
  const [filters, setFilters] = useState(draft);
  const state = useApi<{ items: ProduceRequest[] }>("/api/market/requests", { ...filters, limit: 50 });
  return (
    <div className="stack">
      <form className="filters" role="search" onSubmit={(e) => { e.preventDefault(); setFilters(draft); }}>
        <Field label={t("market.field.crop")}>
          {(id) => <input id={id} type="search" value={draft.crop} onChange={(e) => setDraft({ ...draft, crop: e.target.value })} />}
        </Field>
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={draft.district} onChange={(district) => setDraft({ ...draft, district })} allowAny />}
        </Field>
        <Button type="submit">{t("action.search")}</Button>
      </form>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty /> : data.items.map((request) => <RequestCard key={request.id} request={request} />)}
      </DataView>
    </div>
  );
}

export function RequestsPage() {
  const { t } = useI18n();
  const { hasRole } = useAuth();
  const isBuyer = hasRole("customer");
  const [tab, setTab] = useState<"open" | "mine">(isBuyer ? "mine" : "open");
  return (
    <Page title={t("market.requestsTitle")}>
      {isBuyer && (
        <Tabs value={tab} onChange={setTab} options={[
          { value: "mine", label: t("market.myRequests") },
          { value: "open", label: t("market.openRequests") },
        ]} />
      )}
      {tab === "mine" && isBuyer ? <MyRequests /> : <OpenRequests />}
    </Page>
  );
}
