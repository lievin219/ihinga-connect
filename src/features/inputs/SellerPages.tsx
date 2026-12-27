import { useState, type FormEvent } from "react";
import { api, ApiError } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Card, DataView, Empty, ErrorState, Field, Loading, Page, StatusBadge } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatNumber, formatRwf, todayIso } from "../../lib/format";
import { ProductSelect } from "./BrowseInputs";
import { CATEGORIES, type Offer, type Seller } from "./types";
import "./messages";

function ShopForm({ profile, onSaved }: { profile?: Seller; onSaved: (profile: Seller) => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const [form, setForm] = useState({
    businessName: profile?.businessName ?? "",
    licenseNumber: profile?.licenseNumber ?? "",
    district: profile?.district ?? user!.district,
    sector: profile?.sector ?? "",
    address: profile?.address ?? "",
  });
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api<{ profile: Seller }>("/api/inputs/sellers/me", {
      method: "PUT",
      body: {
        businessName: form.businessName.trim(),
        licenseNumber: form.licenseNumber.trim(),
        district: form.district,
        sector: form.sector.trim() || undefined,
        address: form.address.trim() || undefined,
      },
    }));
    if (result) onSaved(result.profile);
  }

  return (
    <form className="form" onSubmit={submit}>
      <Field label={t("inputs.businessName")}>
        {(id) => <input id={id} value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} required minLength={2} maxLength={160} />}
      </Field>
      <Field label={t("inputs.licenseNumber")}>
        {(id) => <input id={id} value={form.licenseNumber} onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })} required minLength={3} maxLength={64} />}
      </Field>
      <Field label={t("field.district")}>
        {(id) => <DistrictSelect id={id} value={form.district} onChange={(district) => setForm({ ...form, district })} required />}
      </Field>
      <Field label={t("field.sector")}>
        {(id) => <input id={id} value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value })} maxLength={120} />}
      </Field>
      <Field label={t("inputs.address")}>
        {(id) => <input id={id} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} maxLength={300} />}
      </Field>
      {profile && <p className="muted small">{t("inputs.profileSaveNote")}</p>}
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
    </form>
  );
}

function OfferForm({ onSaved }: { onSaved: () => void }) {
  const { t } = useI18n();
  const empty = { productId: "", priceRwf: "", stockQuantity: "", bulkMinQuantity: "", bulkPriceRwf: "", isActive: true };
  const [form, setForm] = useState(empty);
  const [saved, setSaved] = useState(false);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const result = await action.run(() => api("/api/inputs/offers", {
      method: "PUT",
      body: {
        productId: form.productId,
        priceRwf: form.priceRwf,
        stockQuantity: form.stockQuantity,
        bulkMinQuantity: form.bulkMinQuantity || undefined,
        bulkPriceRwf: form.bulkPriceRwf || undefined,
        isActive: form.isActive,
      },
    }));
    if (result) {
      setForm(empty);
      setSaved(true);
      onSaved();
    }
  }

  return (
    <Card title={t("inputs.addOffer")}>
      <form className="form" onSubmit={submit}>
        <Field label={t("inputs.product")}>
          {(id) => <ProductSelect id={id} value={form.productId} onChange={(productId) => setForm({ ...form, productId })} required />}
        </Field>
        <div className="filters">
          <Field label={t("inputs.price")}>
            {(id) => <input id={id} type="number" min="1" inputMode="numeric" value={form.priceRwf} onChange={(e) => setForm({ ...form, priceRwf: e.target.value })} required />}
          </Field>
          <Field label={t("inputs.stock")}>
            {(id) => <input id={id} type="number" min="0" step="0.001" inputMode="decimal" value={form.stockQuantity} onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })} required />}
          </Field>
          <Field label={t("inputs.bulkMin")}>
            {(id) => <input id={id} type="number" min="0.001" step="0.001" inputMode="decimal" value={form.bulkMinQuantity} onChange={(e) => setForm({ ...form, bulkMinQuantity: e.target.value })} />}
          </Field>
          <Field label={t("inputs.bulkPriceField")}>
            {(id) => <input id={id} type="number" min="1" inputMode="numeric" value={form.bulkPriceRwf} onChange={(e) => setForm({ ...form, bulkPriceRwf: e.target.value })} />}
          </Field>
        </div>
        <label className="checkbox">
          <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
          <span>{t("inputs.active")}</span>
        </label>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        {saved && <Alert kind="success">{t("inputs.offerSaved")}</Alert>}
        <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
      </form>
    </Card>
  );
}

function MyOffers() {
  const { t, language } = useI18n();
  const state = useApi<{ items: Offer[] }>("/api/inputs/offers/mine");
  return (
    <div className="stack">
      <h2>{t("inputs.myOffers")}</h2>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty /> : (
          <div className="stack">
            {data.items.map((offer) => (
              <Card key={offer.id} title={<>{offer.product.name} {!offer.isActive && <span className="badge badge-cancelled">{t("inputs.hiddenOffer")}</span>}</>}>
                <p className="price">{t("inputs.priceUnit", { price: formatRwf(offer.priceRwf, language), unit: offer.product.unit })}</p>
                <p className="small muted">{t("inputs.inStock", { quantity: formatNumber(offer.stockQuantity, language), unit: offer.product.unit })}</p>
              </Card>
            ))}
          </div>
        )}
      </DataView>
      <OfferForm onSaved={state.reload} />
    </div>
  );
}

export function SellerProfilePage() {
  const { t } = useI18n();
  const state = useApi<{ profile: Seller }>("/api/inputs/sellers/me");
  const [saved, setSaved] = useState(false);
  const missing = state.error instanceof ApiError && state.error.status === 404;
  const profile = state.data?.profile;

  if (state.loading && !state.data) return <Loading />;
  if (state.error && !missing) return <ErrorState error={state.error} onRetry={state.reload} />;

  return (
    <Page title={t("inputs.sellerProfileTitle")}>
      {saved && <Alert kind="success">{t("inputs.profileSaved")}</Alert>}
      {profile && (
        <Card>
          <p>{t("transport.verification")}: <StatusBadge status={profile.verificationStatus} /></p>
          {profile.verificationStatus === "pending" && <p className="muted small">{t("inputs.profilePending")}</p>}
          {["rejected", "suspended"].includes(profile.verificationStatus) && (
            <Alert kind="warning">{t("inputs.profileRejected", { note: profile.verificationNote ?? "" })}</Alert>
          )}
        </Card>
      )}
      <ShopForm key={profile?.reviewedAt ?? "new"} profile={profile} onSaved={(next) => { state.setData({ profile: next }); setSaved(true); }} />
      {profile?.verificationStatus === "approved" && <MyOffers />}
    </Page>
  );
}

function AddProduct() {
  const { t } = useI18n();
  const empty = { name: "", category: "seed", unit: "", crop: "", manufacturer: "", registrationNumber: "" };
  const [form, setForm] = useState(empty);
  const [saved, setSaved] = useState(false);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const body: Record<string, string> = { name: form.name.trim(), category: form.category, unit: form.unit.trim() };
    for (const field of ["crop", "manufacturer", "registrationNumber"] as const) {
      if (form[field].trim()) body[field] = form[field].trim();
    }
    const result = await action.run(() => api("/api/inputs/products", { method: "POST", body }));
    if (result) {
      setForm(empty);
      setSaved(true);
    }
  }

  return (
    <Card title={t("inputs.addProduct")}>
      <form className="form" onSubmit={submit}>
        <div className="filters">
          <Field label={t("inputs.productName")}>
            {(id) => <input id={id} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} />}
          </Field>
          <Field label={t("inputs.category")}>
            {(id) => (
              <select id={id} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{t(`inputs.category.${c}`)}</option>)}
              </select>
            )}
          </Field>
          <Field label={t("inputs.unit")}>
            {(id) => <input id={id} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} required maxLength={32} />}
          </Field>
          <Field label={t("inputs.crop")}>
            {(id) => <input id={id} value={form.crop} onChange={(e) => setForm({ ...form, crop: e.target.value })} />}
          </Field>
          <Field label={t("inputs.manufacturer")}>
            {(id) => <input id={id} value={form.manufacturer} onChange={(e) => setForm({ ...form, manufacturer: e.target.value })} />}
          </Field>
          <Field label={t("inputs.registrationNumber")}>
            {(id) => <input id={id} value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })} />}
          </Field>
        </div>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        {saved && <Alert kind="success">{t("inputs.productSaved")}</Alert>}
        <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
      </form>
    </Card>
  );
}

function RecordSubsidizedPrice() {
  const { t } = useI18n();
  const empty = { productId: "", season: "", priceRwf: "", district: "", validFrom: todayIso(), validTo: "", source: "" };
  const [form, setForm] = useState(empty);
  const [saved, setSaved] = useState(false);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const result = await action.run(() => api("/api/inputs/prices", {
      method: "POST",
      body: {
        productId: form.productId,
        season: form.season.trim(),
        priceRwf: form.priceRwf,
        district: form.district || undefined,
        validFrom: form.validFrom,
        validTo: form.validTo || undefined,
        source: form.source.trim() || undefined,
      },
    }));
    if (result) {
      setForm({ ...empty, season: form.season, validFrom: form.validFrom });
      setSaved(true);
    }
  }

  return (
    <Card title={t("inputs.recordPrice")}>
      <form className="form" onSubmit={submit}>
        <Field label={t("inputs.product")}>
          {(id) => <ProductSelect id={id} value={form.productId} onChange={(productId) => setForm({ ...form, productId })} required />}
        </Field>
        <div className="filters">
          <Field label={t("inputs.seasonField")}>
            {(id) => <input id={id} value={form.season} onChange={(e) => setForm({ ...form, season: e.target.value })} required maxLength={32} />}
          </Field>
          <Field label={t("inputs.price")}>
            {(id) => <input id={id} type="number" min="0" inputMode="numeric" value={form.priceRwf} onChange={(e) => setForm({ ...form, priceRwf: e.target.value })} required />}
          </Field>
          <Field label={t("field.district")}>
            {(id) => (
              <DistrictSelect id={id} value={form.district} onChange={(district) => setForm({ ...form, district })} allowAny anyLabel={t("inputs.districtNational")} />
            )}
          </Field>
          <Field label={t("inputs.validFrom")}>
            {(id) => <input id={id} type="date" value={form.validFrom} onChange={(e) => setForm({ ...form, validFrom: e.target.value })} required />}
          </Field>
          <Field label={t("inputs.validToField")}>
            {(id) => <input id={id} type="date" min={form.validFrom} value={form.validTo} onChange={(e) => setForm({ ...form, validTo: e.target.value })} />}
          </Field>
          <Field label={t("inputs.source")}>
            {(id) => <input id={id} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} maxLength={200} />}
          </Field>
        </div>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        {saved && <Alert kind="success">{t("inputs.priceSaved")}</Alert>}
        <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
      </form>
    </Card>
  );
}

export function ManageInputsPage() {
  const { t } = useI18n();
  const { hasRole } = useAuth();
  return (
    <Page title={t("inputs.manageTitle")}>
      <p className="muted">{t("inputs.manageDescription")}</p>
      {hasRole("admin", "government") && <AddProduct />}
      <RecordSubsidizedPrice />
    </Page>
  );
}
