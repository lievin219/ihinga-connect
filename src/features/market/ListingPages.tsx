import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Card, DataView, Empty, Field, KeyValue, Page } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDate, formatNumber, formatRwf, todayIso } from "../../lib/format";
import type { Listing } from "./types";
import "./messages";

const PAGE = 20;
const MAX_LIMIT = 100;

export function ListingSummary({ listing }: { listing: Listing }) {
  const { t, language } = useI18n();
  const ready = listing.availableFrom <= todayIso();
  return (
    <>
      <div className="row-between">
        <span className="price">
          {listing.pricePerUnitRwf
            ? t("market.perUnit", { price: formatRwf(listing.pricePerUnitRwf, language), unit: listing.unit })
            : t("market.noPrice")}
        </span>
        {listing.qualityGrade && <span className="badge badge-open">{t("market.gradeLabel", { grade: listing.qualityGrade })}</span>}
      </div>
      <p className="small">
        {t("market.available", { quantity: formatNumber(listing.quantityAvailable, language), unit: listing.unit })}
        {" · "}
        {ready ? t("market.readyNow") : t("market.readyOn", { date: formatDate(listing.availableFrom, language) })}
      </p>
      <p className="muted small">
        {t("market.by", { name: listing.farmer.fullName, district: listing.location.district })}
        {listing.isPerishable && <> · {t("market.perishable")}</>}
        {listing.cooperativeId && <> · {t("market.cooperative")}</>}
      </p>
    </>
  );
}

export function ListingsPage() {
  const { t } = useI18n();
  const [draft, setDraft] = useState({ search: "", district: "", qualityGrade: "", maxPrice: "", availableBy: "" });
  const [filters, setFilters] = useState(draft);
  const [limit, setLimit] = useState(PAGE);
  const state = useApi<{ items: Listing[] }>("/api/crops", { ...filters, limit });

  function apply(event: FormEvent) {
    event.preventDefault();
    setLimit(PAGE);
    setFilters(draft);
  }

  return (
    <Page title={t("market.title")}>
      <form className="filters" onSubmit={apply} role="search">
        <Field label={t("action.search")}>
          {(id) => <input id={id} type="search" placeholder={t("market.searchPlaceholder")} value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} />}
        </Field>
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={draft.district} onChange={(district) => setDraft({ ...draft, district })} allowAny />}
        </Field>
        <Field label={t("market.grade")}>
          {(id) => (
            <select id={id} value={draft.qualityGrade} onChange={(e) => setDraft({ ...draft, qualityGrade: e.target.value })}>
              <option value="">{t("market.anyGrade")}</option>
              {["A", "B", "C"].map((grade) => <option key={grade} value={grade}>{t("market.gradeLabel", { grade })}</option>)}
            </select>
          )}
        </Field>
        <Field label={t("market.maxPrice")}>
          {(id) => <input id={id} type="number" min="0" inputMode="numeric" value={draft.maxPrice} onChange={(e) => setDraft({ ...draft, maxPrice: e.target.value })} />}
        </Field>
        <Field label={t("market.readyBy")}>
          {(id) => <input id={id} type="date" value={draft.availableBy} onChange={(e) => setDraft({ ...draft, availableBy: e.target.value })} />}
        </Field>
        <Button type="submit">{t("action.search")}</Button>
      </form>

      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("market.noListings")}</Empty> : (
          <div className="stack">
            {data.items.map((listing) => (
              <Card key={listing.id} to={`/market/listings/${listing.id}`} title={listing.cropName}>
                <ListingSummary listing={listing} />
              </Card>
            ))}
            {data.items.length === limit && limit < MAX_LIMIT && (
              <Button variant="secondary" onClick={() => setLimit(limit + PAGE)}>{t("action.loadMore")}</Button>
            )}
          </div>
        )}
      </DataView>
    </Page>
  );
}

function FarmerContact({ listingId }: { listingId: string }) {
  const { t } = useI18n();
  const [contact, setContact] = useState<{ fullName: string; phone: string; district: string } | null>(null);
  const action = useAction();

  async function reveal() {
    const result = await action.run(() => api<{ contact: typeof contact }>(`/api/crops/${listingId}/contact`));
    if (result) setContact(result.contact);
  }

  if (contact) {
    return (
      <Alert kind="info">
        <strong>{contact.fullName}</strong> · <a href={`tel:${contact.phone}`}>{contact.phone}</a> · {contact.district}
        <br />
        <span className="small">{t("market.contactNote")}</span>
      </Alert>
    );
  }
  return (
    <>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <Button variant="secondary" onClick={reveal} pending={action.pending}>{t("market.contact")}</Button>
    </>
  );
}

/** Extra actions on a listing, added by other features (for example ordering). */
export const listingActions: Array<(props: { listing: Listing }) => ReactNode> = [];

export function ListingDetailPage() {
  const { listingId } = useParams();
  const { t, language } = useI18n();
  const { user } = useAuth();
  const state = useApi<{ listing: Listing }>(`/api/crops/${listingId}`);

  return (
    <Page title={state.data?.listing.cropName ?? t("market.listingTitle")} back="/market">
      <DataView state={state}>
        {({ listing }) => (
          <div className="stack">
            <Card>
              <ListingSummary listing={listing} />
              {listing.description && <p>{listing.description}</p>}
              <KeyValue items={[
                listing.unitWeightKg && listing.unit.toLowerCase() !== "kg"
                  ? [t("market.weightPerUnit"), `${formatNumber(listing.unitWeightKg, language)} kg`] : null,
                [t("market.location"), [listing.location.sector, listing.location.district, listing.location.province].filter(Boolean).join(", ")],
              ]} />
            </Card>
            {user ? (
              <div className="stack">
                {listingActions.map((Action, index) => <Action key={index} listing={listing} />)}
                {user.id !== listing.farmer.id && <FarmerContact listingId={listing.id} />}
              </div>
            ) : (
              <Alert kind="info">
                <Link to="/login" state={{ from: `/market/listings/${listing.id}` }}>{t("market.signInToContact")}</Link>
              </Alert>
            )}
          </div>
        )}
      </DataView>
    </Page>
  );
}
