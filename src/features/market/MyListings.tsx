import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Card, DataView, Empty, Field, Page } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { PhotoInput } from "../../components/PhotoInput";
import { useI18n } from "../../i18n";
import { todayIso } from "../../lib/format";
import { ListingSummary } from "./ListingPages";
import type { Listing } from "./types";
import "./messages";

export function MyListingsPage() {
  const { t } = useI18n();
  const state = useApi<{ items: Listing[] }>("/api/crops/mine");
  const action = useAction();

  async function toggle(listing: Listing) {
    const result = await action.run(() => api<{ listing: Listing }>(`/api/crops/${listing.id}`, {
      method: "PATCH", body: { isAvailable: !listing.isAvailable },
    }), { success: t("feedback.saved") });
    if (result && state.data) {
      state.setData({ items: state.data.items.map((item) => (item.id === listing.id ? result.listing : item)) });
    }
  }

  async function remove(listing: Listing) {
    if (!window.confirm(t("market.deleteConfirm"))) return;
    const done = await action.run(() => api(`/api/crops/${listing.id}`, { method: "DELETE" }).then(() => true), { success: t("feedback.deleted") });
    if (done && state.data) state.setData({ items: state.data.items.filter((item) => item.id !== listing.id) });
  }

  return (
    <Page title={t("market.mineTitle")} actions={<Link to="/market/new" className="button button-primary">{t("market.new")}</Link>}>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty /> : (
          <div className="stack">
            {data.items.map((listing) => (
              <Card
                key={listing.id}
                title={<>{listing.cropName} {!listing.isAvailable && <span className="badge badge-cancelled">{t("market.hidden")}</span>}</>}
                footer={(
                  <>
                    <Link to={`/market/listings/${listing.id}/edit`} className="button button-secondary">{t("action.edit")}</Link>
                    <Button variant="ghost" onClick={() => toggle(listing)} disabled={action.pending}>
                      {listing.isAvailable ? t("market.hide") : t("market.show")}
                    </Button>
                    {!listing.cooperativeId && (
                      <Button variant="ghost" onClick={() => remove(listing)} disabled={action.pending}>{t("action.delete")}</Button>
                    )}
                  </>
                )}
              >
                <ListingSummary listing={listing} />
              </Card>
            ))}
          </div>
        )}
      </DataView>
    </Page>
  );
}

interface FormState {
  cropName: string;
  quantityAvailable: string;
  unit: string;
  unitWeightKg: string;
  pricePerUnitRwf: string;
  qualityGrade: string;
  availableFrom: string;
  district: string;
  sector: string;
  description: string;
  isPerishable: boolean;
  photoUrl: string | null;
}

function toForm(listing: Listing | undefined, district: string): FormState {
  return {
    cropName: listing?.cropName ?? "",
    quantityAvailable: listing ? String(Number(listing.quantityAvailable)) : "",
    unit: listing?.unit ?? "kg",
    unitWeightKg: listing?.unitWeightKg ? String(Number(listing.unitWeightKg)) : "",
    pricePerUnitRwf: listing?.pricePerUnitRwf ? String(Number(listing.pricePerUnitRwf)) : "",
    qualityGrade: listing?.qualityGrade ?? "",
    availableFrom: listing?.availableFrom ?? todayIso(),
    district: listing?.location.district ?? district,
    sector: listing?.location.sector ?? "",
    description: listing?.description ?? "",
    isPerishable: listing?.isPerishable ?? false,
    photoUrl: listing?.photoUrl ?? null,
  };
}

function ListingForm({ listing }: { listing?: Listing }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(() => toForm(listing, user!.district));
  const [uploading, setUploading] = useState(false);
  const action = useAction();
  const isKg = ["kg", "kgs", "kilogram", "kilograms"].includes(form.unit.trim().toLowerCase());
  const set = <K extends keyof FormState>(field: K, value: FormState[K]) => setForm((current) => ({ ...current, [field]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const editing = Boolean(listing);
    // On edit, empty optional fields are sent as null to clear them; on create they are left out.
    const empty = editing ? null : undefined;
    const body = {
      cropName: form.cropName.trim(),
      quantityAvailable: form.quantityAvailable,
      unit: form.unit.trim(),
      unitWeightKg: isKg ? undefined : form.unitWeightKg || empty,
      pricePerUnitRwf: form.pricePerUnitRwf || empty,
      qualityGrade: form.qualityGrade || empty,
      availableFrom: form.availableFrom,
      district: form.district,
      sector: form.sector.trim() || empty,
      description: form.description.trim() || empty,
      isPerishable: form.isPerishable,
      photoUrl: form.photoUrl ?? empty,
    };
    const result = await action.run(() => api<{ listing: Listing }>(editing ? `/api/crops/${listing!.id}` : "/api/crops", {
      method: editing ? "PATCH" : "POST", body,
    }), { success: t("feedback.saved") });
    if (result) navigate("/market/mine");
  }

  return (
    <form className="form" onSubmit={submit}>
      <Field label={t("market.field.crop")}>
        {(id) => <input id={id} value={form.cropName} onChange={(e) => set("cropName", e.target.value)} required maxLength={120} />}
      </Field>
      <div className="filters">
        <Field label={t("market.field.quantity")}>
          {(id) => <input id={id} type="number" inputMode="decimal" min="0.001" step="0.001" value={form.quantityAvailable} onChange={(e) => set("quantityAvailable", e.target.value)} required />}
        </Field>
        <Field label={t("market.field.unit")} hint={t("market.field.unitHint")}>
          {(id) => <input id={id} value={form.unit} onChange={(e) => set("unit", e.target.value)} required maxLength={40} />}
        </Field>
        {!isKg && (
          <Field label={t("market.field.unitWeight")} hint={t("market.field.unitWeightHint")}>
            {(id) => <input id={id} type="number" inputMode="decimal" min="0.001" step="0.001" value={form.unitWeightKg} onChange={(e) => set("unitWeightKg", e.target.value)} />}
          </Field>
        )}
      </div>
      <Field label={t("market.field.price")} hint={t("market.field.priceHint")}>
        {(id) => <input id={id} type="number" inputMode="numeric" min="1" step="1" value={form.pricePerUnitRwf} onChange={(e) => set("pricePerUnitRwf", e.target.value)} />}
      </Field>
      <Field label={t("market.grade")}>
        {(id) => (
          <select id={id} value={form.qualityGrade} onChange={(e) => set("qualityGrade", e.target.value)}>
            <option value="">–</option>
            {["A", "B", "C"].map((grade) => <option key={grade} value={grade}>{t("market.gradeLabel", { grade })}</option>)}
          </select>
        )}
      </Field>
      <Field label={t("market.field.availableFrom")} hint={t("market.field.availableFromHint")}>
        {(id) => <input id={id} type="date" value={form.availableFrom} onChange={(e) => set("availableFrom", e.target.value)} required />}
      </Field>
      <Field label={t("field.district")}>
        {(id) => <DistrictSelect id={id} value={form.district} onChange={(district) => set("district", district)} required />}
      </Field>
      <Field label={t("field.sector")}>
        {(id) => <input id={id} value={form.sector} onChange={(e) => set("sector", e.target.value)} maxLength={120} />}
      </Field>
      <Field label={t("market.field.description")}>
        {(id) => <textarea id={id} value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={1000} />}
      </Field>
      <label className="checkbox">
        <input type="checkbox" checked={form.isPerishable} onChange={(e) => set("isPerishable", e.target.checked)} />
        <span>{t("market.field.perishable")}</span>
      </label>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <PhotoInput value={form.photoUrl} onChange={(url) => set("photoUrl", url)} onBusyChange={setUploading} />
      <Button type="submit" pending={action.pending} disabled={uploading}>{t("action.save")}</Button>
    </form>
  );
}

export function NewListingPage() {
  const { t } = useI18n();
  return <Page title={t("market.newTitle")} back="/market/mine"><ListingForm /></Page>;
}

export function EditListingPage() {
  const { listingId } = useParams();
  const { t } = useI18n();
  // The public endpoint hides unavailable listings, so read the farmer's own list.
  const state = useApi<{ items: Listing[] }>("/api/crops/mine");
  return (
    <Page title={t("market.editTitle")} back="/market/mine">
      <DataView state={state}>
        {(data) => {
          const listing = data.items.find((item) => item.id === listingId);
          return listing ? <ListingForm listing={listing} /> : <Alert kind="warning">{t("state.notFound")}</Alert>;
        }}
      </DataView>
    </Page>
  );
}
