import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Card, DataView, Empty, Field, KeyValue, Page, StatusBadge } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDate, formatDateTime, formatNumber, formatRwf } from "../../lib/format";
import type { GroupOrder } from "../orders/types";
import "../trust/messages";
import "../transport/messages";
import "./messages";

type Decision = "approved" | "rejected" | "suspended";
type VerificationStatus = "pending" | Decision;

function StatusFilter({ value, onChange, options, labelPrefix }: {
  value: string; onChange: (value: string) => void; options: string[]; labelPrefix: string;
}) {
  const { t } = useI18n();
  return (
    <div className="filters">
      <Field label={t("field.status")}>
        {(id) => (
          <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
            {options.map((option) => <option key={option} value={option}>{t(`${labelPrefix}.${option}`)}</option>)}
          </select>
        )}
      </Field>
    </div>
  );
}

/** Approve, reject or suspend a driver or seller, with an optional note sent to them. */
function ReviewForm({ path, status, onDone }: { path: string; status: VerificationStatus; onDone: () => void }) {
  const { t } = useI18n();
  const [note, setNote] = useState("");
  const action = useAction();
  const decisions: Decision[] = status === "approved" ? ["suspended"] : status === "pending" ? ["approved", "rejected"] : ["approved"];

  async function decide(decision: Decision) {
    const result = await action.run(() => api(path, { method: "POST", body: { decision, note: note.trim() || undefined } }), { success: t("feedback.saved") });
    if (result) {
      setNote("");
      onDone();
    }
  }

  return (
    <div className="stack">
      <Field label={t("admin.noteForUser")}>
        {(id) => <textarea id={id} rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />}
      </Field>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <div className="row">
        {decisions.map((decision) => (
          <Button
            key={decision}
            variant={decision === "approved" ? "primary" : "danger"}
            disabled={action.pending}
            onClick={() => decide(decision)}
          >
            {t(decision === "approved" ? "admin.approve" : decision === "rejected" ? "admin.reject" : "admin.suspend")}
          </Button>
        ))}
      </div>
    </div>
  );
}

function ReviewQueue<T extends { userId: string; verificationStatus: VerificationStatus }>({ title, listPath, reviewPath, render }: {
  title: string;
  listPath: string;
  reviewPath: (userId: string) => string;
  render: (item: T) => ReactNode;
}) {
  const { t } = useI18n();
  const [status, setStatus] = useState<string>("pending");
  const state = useApi<{ items: T[] }>(listPath, { status, limit: 50 });
  return (
    <Page title={title} back="/admin">
      <StatusFilter value={status} onChange={setStatus} options={["pending", "approved", "rejected", "suspended"]} labelPrefix="status" />
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("admin.nothingWaiting")}</Empty> : (
          <div className="stack">
            {data.items.map((item) => (
              <div key={item.userId} className="card">
                {render(item)}
                <ReviewForm path={reviewPath(item.userId)} status={item.verificationStatus} onDone={state.reload} />
              </div>
            ))}
          </div>
        )}
      </DataView>
    </Page>
  );
}

// ---- Drivers ----

interface DriverProfile {
  userId: string;
  fullName: string;
  phone: string;
  nationalId: string;
  licenseNumber: string;
  licenseExpiresOn: string;
  insurancePolicyNumber: string;
  insuranceExpiresOn: string;
  transportPermitNumber: string | null;
  vehiclePlate: string;
  vehicleType: string;
  capacityKg: string;
  isCovered: boolean;
  isRefrigerated: boolean;
  homeDistrict: string;
  verificationStatus: VerificationStatus;
  verificationNote: string | null;
  noShows90Days?: number;
  createdAt: string;
}

export function DriverReviewPage() {
  const { t, language } = useI18n();
  const yes = (value: boolean) => t(value ? "admin.yes" : "admin.no");
  return (
    <ReviewQueue<DriverProfile>
      title={t("admin.drivers")}
      listPath="/api/transport/drivers"
      reviewPath={(userId) => `/api/transport/drivers/${userId}/review`}
      render={(driver) => (
        <>
          <h2 className="card-title">{driver.fullName} <StatusBadge status={driver.verificationStatus} labelPrefix="status" /></h2>
          <KeyValue items={[
            [t("field.phone"), driver.phone],
            [t("admin.nationalId"), driver.nationalId],
            [t("admin.license"), driver.licenseNumber],
            [t("admin.licenseExpires"), formatDate(driver.licenseExpiresOn, language)],
            [t("admin.insurance"), driver.insurancePolicyNumber],
            [t("admin.insuranceExpires"), formatDate(driver.insuranceExpiresOn, language)],
            !!driver.transportPermitNumber && [t("admin.permit"), driver.transportPermitNumber],
            [t("admin.vehicle"), `${driver.vehiclePlate} · ${t(`transport.vehicle.${driver.vehicleType}`)}`],
            [t("admin.capacity"), `${formatNumber(driver.capacityKg, language)} kg`],
            [t("admin.covered"), yes(driver.isCovered)],
            [t("admin.refrigerated"), yes(driver.isRefrigerated)],
            [t("field.district"), driver.homeDistrict],
          ]} />
          {driver.verificationNote && <p className="muted small">{driver.verificationNote}</p>}
          {!!driver.noShows90Days && (
            <Alert kind={driver.noShows90Days >= 3 ? "warning" : "info"}>{t("admin.noShows", { count: driver.noShows90Days })}</Alert>
          )}
          <Link className="small" to={`/people/${driver.userId}`}>{t("trust.recordTitle")}</Link>
        </>
      )}
    />
  );
}

// ---- Input sellers ----

interface SellerProfile {
  userId: string;
  businessName: string;
  licenseNumber: string | null;
  district: string;
  sector: string | null;
  address: string | null;
  phone: string | null;
  verificationStatus: VerificationStatus;
  verificationNote?: string | null;
}

export function SellerReviewPage() {
  const { t } = useI18n();
  return (
    <ReviewQueue<SellerProfile>
      title={t("admin.sellers")}
      listPath="/api/inputs/sellers/queue"
      reviewPath={(userId) => `/api/inputs/sellers/${userId}/review`}
      render={(seller) => (
        <>
          <h2 className="card-title">{seller.businessName} <StatusBadge status={seller.verificationStatus} labelPrefix="status" /></h2>
          <KeyValue items={[
            !!seller.phone && [t("field.phone"), seller.phone],
            [t("admin.license"), seller.licenseNumber ?? "—"],
            [t("field.district"), [seller.sector, seller.district].filter(Boolean).join(", ")],
            !!seller.address && [t("admin.address"), seller.address],
          ]} />
          {seller.verificationNote && <p className="muted small">{seller.verificationNote}</p>}
        </>
      )}
    />
  );
}

// ---- Disputes ----

interface Dispute {
  id: string;
  groupOrderId: string;
  cropName: string;
  openedBy: { id: string; fullName: string };
  againstUserId: string | null;
  category: string;
  description: string;
  status: "open" | "under_review" | "resolved" | "rejected";
  resolutionNote: string | null;
  refund: { userId: string; amountRwf: string } | null;
  createdAt: string;
}

function DisputeReview({ dispute, onDone }: { dispute: Dispute; onDone: () => void }) {
  const { t, language } = useI18n();
  const [note, setNote] = useState("");
  const [refund, setRefund] = useState(false);
  const [refundTo, setRefundTo] = useState("");
  const [amount, setAmount] = useState("");
  const action = useAction();
  const order = useApi<{ order: GroupOrder }>(refund ? `/api/orders/${dispute.groupOrderId}` : null);
  const buyers = order.data?.order.participants?.filter((p) => p.status === "paid") ?? [];

  async function decide(status: "under_review" | "resolved" | "rejected", event?: FormEvent) {
    event?.preventDefault();
    const body: Record<string, unknown> = { status, note: note.trim() || undefined };
    if (status === "resolved" && refund) body.refund = { userId: refundTo, amountRwf: amount };
    const result = await action.run(() => api(`/api/trust/disputes/${dispute.id}/review`, { method: "POST", body }), { success: t("feedback.saved") });
    if (result) onDone();
  }

  return (
    <form className="form" onSubmit={(event) => decide("resolved", event)}>
      <Field label={t("admin.decisionNote")}>
        {(id) => <textarea id={id} rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />}
      </Field>
      <label className="checkbox">
        <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} />
        {t("admin.giveRefund")}
      </label>
      {refund && (
        <DataView state={order}>
          {() => (
            <div className="filters">
              <Field label={t("admin.refundTo")}>
                {(id) => (
                  <select id={id} value={refundTo} onChange={(e) => setRefundTo(e.target.value)} required>
                    <option value="" disabled>—</option>
                    {buyers.map((p) => (
                      <option key={p.buyer.id} value={p.buyer.id}>
                        {p.buyer.fullName} ({formatRwf(Number(p.goodsAmountRwf) + Number(p.transportShareRwf ?? 0), language)})
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label={t("admin.refundAmount")}>
                {(id) => <input id={id} type="number" min="1" step="1" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} required />}
              </Field>
            </div>
          )}
        </DataView>
      )}
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <div className="row">
        {dispute.status === "open" && !refund && (
          <Button type="button" variant="secondary" disabled={action.pending} onClick={() => decide("under_review")}>{t("admin.markReviewing")}</Button>
        )}
        <Button type="submit" pending={action.pending}>{t("admin.resolve")}</Button>
        {!refund && <Button type="button" variant="danger" disabled={action.pending} onClick={() => decide("rejected")}>{t("admin.reject")}</Button>}
      </div>
    </form>
  );
}

export function DisputeReviewPage() {
  const { t, language } = useI18n();
  const [status, setStatus] = useState("open");
  const state = useApi<{ items: Dispute[] }>("/api/trust/disputes", { status, limit: 50 });
  return (
    <Page title={t("admin.disputes")} back="/admin">
      <StatusFilter value={status} onChange={setStatus} options={["open", "under_review", "resolved", "rejected"]} labelPrefix="admin.dispute" />
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("admin.nothingWaiting")}</Empty> : (
          <div className="stack">
            {data.items.map((dispute) => (
              <Card key={dispute.id} title={<>{t(`trust.category.${dispute.category}`)} · {dispute.cropName} <StatusBadge status={dispute.status} labelPrefix="admin.dispute" /></>}>
                <p className="muted small">{dispute.openedBy.fullName} · {formatDateTime(dispute.createdAt, language)}</p>
                <p>{dispute.description}</p>
                <Link className="small" to={`/orders/${dispute.groupOrderId}`}>{t("admin.openOrder")}</Link>
                {dispute.resolutionNote && <p className="small">{dispute.resolutionNote}</p>}
                {dispute.refund && <p className="small">{t("trust.refund", { amount: formatRwf(dispute.refund.amountRwf, language) })}</p>}
                {["open", "under_review"].includes(dispute.status) && <DisputeReview dispute={dispute} onDone={state.reload} />}
              </Card>
            ))}
          </div>
        )}
      </DataView>
    </Page>
  );
}

// ---- Delivery hubs ----

interface Hub { id: string; name: string; district: string; sector: string | null; address: string | null; isActive: boolean }

function AddHub({ onDone }: { onDone: () => void }) {
  const { t } = useI18n();
  const empty = { name: "", district: "", sector: "", address: "" };
  const [form, setForm] = useState(empty);
  const action = useAction();
  const set = (key: keyof typeof empty) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api("/api/hubs", {
      method: "POST",
      body: { name: form.name.trim(), district: form.district, sector: form.sector.trim() || null, address: form.address.trim() || null },
    }), { success: t("feedback.saved") });
    if (result) {
      setForm(empty);
      onDone();
    }
  }

  return (
    <Card title={t("admin.addHub")}>
      <form className="form" onSubmit={submit}>
        <Field label={t("admin.hubName")}>
          {(id) => <input id={id} value={form.name} onChange={(e) => set("name")(e.target.value)} required />}
        </Field>
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={form.district} onChange={set("district")} required />}
        </Field>
        <Field label={t("field.sector")}>
          {(id) => <input id={id} value={form.sector} onChange={(e) => set("sector")(e.target.value)} />}
        </Field>
        <Field label={t("admin.address")}>
          {(id) => <input id={id} value={form.address} onChange={(e) => set("address")(e.target.value)} maxLength={300} />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <Button type="submit" pending={action.pending}>{t("admin.addHub")}</Button>
      </form>
    </Card>
  );
}

function HubCard({ hub, onChange }: { hub: Hub; onChange: () => void }) {
  const { t } = useI18n();
  const action = useAction();
  async function toggle() {
    const result = await action.run(() => api(`/api/hubs/${hub.id}`, { method: "PATCH", body: { isActive: !hub.isActive } }), { success: t("feedback.saved") });
    if (result) onChange();
  }
  return (
    <Card title={<>{hub.name}{!hub.isActive && <> <span className="badge badge-cancelled">{t("admin.hubClosed")}</span></>}</>}>
      <p className="small">{[hub.address, hub.sector, hub.district].filter(Boolean).join(", ")}</p>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <Button variant={hub.isActive ? "ghost" : "secondary"} onClick={toggle} pending={action.pending}>
        {t(hub.isActive ? "admin.closeHub" : "admin.reopenHub")}
      </Button>
    </Card>
  );
}

export function HubsPage() {
  const { t } = useI18n();
  const state = useApi<{ items: Hub[] }>("/api/hubs", { includeClosed: true });
  return (
    <Page title={t("admin.hubs")} back="/admin">
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("admin.noHubs")}</Empty> : (
          <div className="stack">{data.items.map((hub) => <HubCard key={hub.id} hub={hub} onChange={state.reload} />)}</div>
        )}
      </DataView>
      <AddHub onDone={state.reload} />
    </Page>
  );
}
