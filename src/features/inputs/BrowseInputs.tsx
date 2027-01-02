import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Card, DataView, Empty, Field, Page, Tabs } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDate, formatNumber, formatRwf } from "../../lib/format";
import { CATEGORIES, type InputOrder, type Offer, type Product, type Seller, type SubsidizedPrice } from "./types";
import "./messages";

export function useProducts(category = "") {
  return useApi<{ items: Product[] }>("/api/inputs/products", { category, limit: 100 });
}

export function ProductSelect({ id, value, onChange, allowAny = false, required = false }: {
  id: string; value: string; onChange: (value: string) => void; allowAny?: boolean; required?: boolean;
}) {
  const { t } = useI18n();
  const products = useProducts();
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} required={required}>
      <option value="">{allowAny ? t("inputs.anyProduct") : "–"}</option>
      {products.data?.items.map((product) => (
        <option key={product.id} value={product.id}>{product.name} ({product.unit})</option>
      ))}
    </select>
  );
}

function CategorySelect({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const { t } = useI18n();
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t("inputs.anyCategory")}</option>
      {CATEGORIES.map((category) => <option key={category} value={category}>{t(`inputs.category.${category}`)}</option>)}
    </select>
  );
}

function PricesTab({ district }: { district: string }) {
  const { t, language } = useI18n();
  const [category, setCategory] = useState("");
  const state = useApi<{ district: string | null; items: SubsidizedPrice[] }>("/api/inputs/prices", { district, category });
  return (
    <div className="stack">
      <Field label={t("inputs.category")}>{(id) => <CategorySelect id={id} value={category} onChange={setCategory} />}</Field>
      <Alert kind="info">{t("inputs.fairPrice")}</Alert>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("inputs.noPrices")}</Empty> : (
          <div className="stack">
            {data.district && <h2>{t("inputs.pricesFor", { district: data.district })}</h2>}
            {data.items.map((price) => (
              <Card key={price.product.id} title={price.product.name}>
                <p className="price">{t("inputs.priceUnit", { price: formatRwf(price.priceRwf, language), unit: price.product.unit })}</p>
                <p className="muted small">
                  {t(`inputs.category.${price.product.category}`)} · {t(`inputs.scope.${price.scope}`)} · {t("inputs.season", { season: price.season })}
                  {price.validTo && <> · {t("inputs.validTo", { date: formatDate(price.validTo, language) })}</>}
                </p>
              </Card>
            ))}
          </div>
        )}
      </DataView>
    </div>
  );
}

function StartInputOrder({ offer }: { offer: Offer }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api<{ order: InputOrder }>("/api/inputs/group-orders", {
      method: "POST",
      body: { offerId: offer.id, quantity, closesAt: closesAt ? new Date(`${closesAt}T18:00:00`).toISOString() : undefined },
    }), { success: t("feedback.saved") });
    if (result) navigate(`/inputs/group-orders/${result.order.id}`);
  }

  if (!open) return <Button variant="secondary" onClick={() => setOpen(true)}>{t("inputs.startGroup")}</Button>;
  return (
    <form className="form" onSubmit={submit}>
      <p className="muted small">{t("inputs.startGroupHelp")}</p>
      <Field label={t("inputs.quantity", { unit: offer.product.unit })}>
        {(id) => <input id={id} type="number" min="0.001" step="0.001" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />}
      </Field>
      <Field label={t("inputs.closesAt")}>
        {(id) => <input id={id} type="date" value={closesAt} onChange={(e) => setClosesAt(e.target.value)} />}
      </Field>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <Button type="submit" pending={action.pending}>{t("inputs.startGroup")}</Button>
    </form>
  );
}

export function OfferCard({ offer, showSeller = true }: { offer: Offer; showSeller?: boolean }) {
  const { t, language } = useI18n();
  const { hasRole } = useAuth();
  return (
    <Card title={offer.product.name}>
      <p className="price">{t("inputs.priceUnit", { price: formatRwf(offer.priceRwf, language), unit: offer.product.unit })}</p>
      {offer.bulkMinQuantity && offer.bulkPriceRwf && (
        <p className="small">{t("inputs.bulk", { price: formatRwf(offer.bulkPriceRwf, language), quantity: formatNumber(offer.bulkMinQuantity, language) })}</p>
      )}
      <p className="muted small">
        {t("inputs.inStock", { quantity: formatNumber(offer.stockQuantity, language), unit: offer.product.unit })}
        {showSeller && <> · <Link to={`/inputs/sellers/${offer.seller.userId}`}>{offer.seller.businessName}</Link>, {offer.seller.district}</>}
      </p>
      {hasRole("farmer") && <StartInputOrder offer={offer} />}
    </Card>
  );
}

function OffersTab({ district }: { district: string }) {
  const { t } = useI18n();
  const [productId, setProductId] = useState("");
  const state = useApi<{ items: Offer[] }>("/api/inputs/offers", { productId, district, limit: 50 });
  return (
    <div className="stack">
      <Field label={t("inputs.product")}>{(id) => <ProductSelect id={id} value={productId} onChange={setProductId} allowAny />}</Field>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("inputs.noOffers")}</Empty> : (
          <div className="stack">{data.items.map((offer) => <OfferCard key={offer.id} offer={offer} />)}</div>
        )}
      </DataView>
    </div>
  );
}

function SellersTab({ district }: { district: string }) {
  const { t } = useI18n();
  const state = useApi<{ items: Seller[] }>("/api/inputs/sellers", { district, limit: 50 });
  return (
    <DataView state={state}>
      {(data) => data.items.length === 0 ? <Empty>{t("inputs.noSellers")}</Empty> : (
        <div className="stack">
          {data.items.map((seller) => (
            <Card key={seller.userId} to={`/inputs/sellers/${seller.userId}`} title={seller.businessName}>
              <p className="small">{[seller.address, seller.sector, seller.district].filter(Boolean).join(", ")}</p>
              <p className="muted small">
                ✓ {t("inputs.verified")}
                {seller.proximity && <> · {t(`inputs.proximity.${seller.proximity}`)}</>}
              </p>
            </Card>
          ))}
        </div>
      )}
    </DataView>
  );
}

export function InputsPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [tab, setTab] = useState<"prices" | "offers" | "sellers">("prices");
  const [district, setDistrict] = useState(user?.district ?? "");
  return (
    <Page title={t("inputs.title")}>
      <Field label={t("field.district")}>
        {(id) => <DistrictSelect id={id} value={district} onChange={setDistrict} allowAny />}
      </Field>
      <Tabs value={tab} onChange={setTab} options={[
        { value: "prices", label: t("inputs.prices") },
        { value: "offers", label: t("inputs.offers") },
        { value: "sellers", label: t("inputs.sellers") },
      ]} />
      {tab === "prices" && <PricesTab district={district} />}
      {tab === "offers" && <OffersTab district={district} />}
      {tab === "sellers" && <SellersTab district={district} />}
    </Page>
  );
}

export function SellerPage() {
  const { userId } = useParams();
  const { t } = useI18n();
  const state = useApi<{ seller: Seller; offers: Offer[] }>(`/api/inputs/sellers/${userId}`);
  return (
    <Page title={state.data?.seller.businessName ?? t("inputs.sellerTitle")} back="/inputs">
      <DataView state={state}>
        {({ seller, offers }) => (
          <div className="stack">
            <Card>
              <p>✓ {t("inputs.verified")} · {t("inputs.licence", { number: seller.licenseNumber })}</p>
              <p className="small">{[seller.address, seller.sector, seller.district].filter(Boolean).join(", ")}</p>
              {seller.phone && <p className="small"><a href={`tel:${seller.phone}`}>{seller.phone}</a></p>}
            </Card>
            {offers.length === 0 ? <Empty>{t("inputs.noOffers")}</Empty> : offers.map((offer) => <OfferCard key={offer.id} offer={offer} showSeller={false} />)}
          </div>
        )}
      </DataView>
    </Page>
  );
}
