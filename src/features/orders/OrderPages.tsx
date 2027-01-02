import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Card, DataView, Empty, Field, KeyValue, Page, StatusBadge, Tabs } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDate, formatDateTime, formatNumber, formatRwf } from "../../lib/format";
import { normalizePhone } from "../../lib/phone";
import type { Listing } from "../market/types";
import type { GroupOrder, Hub, Payment } from "./types";
import "./messages";

export function OrderCard({ order }: { order: GroupOrder }) {
  const { t, language } = useI18n();
  return (
    <Card to={`/orders/${order.id}`} title={<>{order.cropName} <StatusBadge status={order.status} labelPrefix="orders.status" /></>}>
      <p className="small">
        {t("orders.total", {
          quantity: formatNumber(order.totalQuantity, language), unit: order.unit, kg: formatNumber(order.totalWeightKg, language),
        })}
        {" · "}{t("orders.buyers", { count: order.participantCount })}
      </p>
      <p className="muted small">
        {t("orders.from", { name: order.farmer.fullName, district: order.farmer.pickupDistrict })}
        <br />
        {t("orders.toHub", { hub: order.hub.name, district: order.hub.district })}
      </p>
    </Card>
  );
}

export function OrdersPage() {
  const { t } = useI18n();
  const { hasRole } = useAuth();
  const isBuyer = hasRole("customer");
  const [tab, setTab] = useState<"mine" | "open">("mine");
  const [district, setDistrict] = useState("");
  const mine = useApi<{ items: GroupOrder[] }>(tab === "mine" ? "/api/group-orders/mine" : null, { limit: 50 });
  const open = useApi<{ items: GroupOrder[] }>(tab === "open" ? "/api/group-orders" : null, { district, limit: 50 });
  const state = tab === "mine" ? mine : open;

  return (
    <Page title={t("orders.title")}>
      <p className="muted">{hasRole("farmer") ? t("orders.farmerDescription") : t("orders.description")}</p>
      {isBuyer && (
        <Tabs value={tab} onChange={setTab} options={[
          { value: "mine", label: t("orders.mine") },
          { value: "open", label: t("orders.open") },
        ]} />
      )}
      {tab === "open" && (
        <Field label={t("orders.hubDistrict")}>
          {(id) => <DistrictSelect id={id} value={district} onChange={setDistrict} allowAny />}
        </Field>
      )}
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("orders.none")}</Empty> : (
          <div className="stack">{data.items.map((order) => <OrderCard key={order.id} order={order} />)}</div>
        )}
      </DataView>
    </Page>
  );
}

function HubSelect({ id, value, onChange }: { id: string; value: string; onChange: (value: string) => void }) {
  const { t } = useI18n();
  const hubs = useApi<{ items: Hub[] }>("/api/hubs");
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} required>
      <option value="">{t("orders.chooseHub")}</option>
      {hubs.data?.items.map((hub) => (
        <option key={hub.id} value={hub.id}>{hub.name} ({hub.district})</option>
      ))}
    </select>
  );
}

/** On a listing page: lets a buyer start a group order or join one already open. */
export function OrderListingAction({ listing }: { listing: Listing }) {
  const { t, language } = useI18n();
  const { hasRole } = useAuth();
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState("");
  const [hubId, setHubId] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const action = useAction();
  const isBuyer = hasRole("customer");
  const openOrders = useApi<{ items: GroupOrder[] }>(isBuyer ? "/api/group-orders" : null, { listingId: listing.id });

  if (!isBuyer) return null;
  if (!listing.pricePerUnitRwf || !listing.unitWeightKg) return <Alert kind="info">{t("orders.needsPrice")}</Alert>;

  async function start(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api<{ order: GroupOrder }>("/api/group-orders", {
      method: "POST",
      body: {
        listingId: listing.id,
        quantity,
        hubId,
        closesAt: closesAt ? new Date(`${closesAt}T18:00:00`).toISOString() : undefined,
      },
    }), { success: t("feedback.saved") });
    if (result) navigate(`/orders/${result.order.id}`);
  }

  return (
    <>
      {openOrders.data && openOrders.data.items.length > 0 && (
        <div className="stack">
          <h2>{t("orders.joinExisting")}</h2>
          {openOrders.data.items.map((order) => <OrderCard key={order.id} order={order} />)}
        </div>
      )}
      <Card title={t("orders.start")}>
        <p className="muted small">{t("orders.startHelp")}</p>
        <p className="small">{t("orders.availableNow", { quantity: formatNumber(listing.quantityAvailable, language), unit: listing.unit })}</p>
        <form className="form" onSubmit={start}>
          <Field label={t("orders.quantity", { unit: listing.unit })}>
            {(id) => <input id={id} type="number" inputMode="decimal" min="0.001" step="0.001" max={Number(listing.quantityAvailable)} value={quantity} onChange={(e) => setQuantity(e.target.value)} required />}
          </Field>
          <Field label={t("orders.hub")}>
            {(id) => <HubSelect id={id} value={hubId} onChange={setHubId} />}
          </Field>
          <Field label={t("orders.closesAt")}>
            {(id) => <input id={id} type="date" value={closesAt} onChange={(e) => setClosesAt(e.target.value)} />}
          </Field>
          {quantity && (
            <p className="price">{formatRwf(Number(quantity) * Number(listing.pricePerUnitRwf), language)}</p>
          )}
          {action.error && <Alert kind="error">{action.error}</Alert>}
          <Button type="submit" pending={action.pending}>{t("orders.startButton")}</Button>
        </form>
      </Card>
    </>
  );
}

const POLL_MS = 3000;

function PayShare({ order, amountDue, onPaid }: { order: GroupOrder; amountDue: string; onPaid: () => void }) {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const [phone, setPhone] = useState(user!.phone);
  const [payment, setPayment] = useState<Payment | null>(null);
  const action = useAction();

  // Poll the payment while the buyer approves it on their phone.
  useEffect(() => {
    if (payment?.status !== "pending") return undefined;
    const timer = window.setInterval(async () => {
      const result = await api<{ payment: Payment }>(`/api/payments/${payment.id}`).catch(() => null);
      if (result && result.payment.status !== "pending") {
        setPayment(result.payment);
        if (result.payment.status === "succeeded") onPaid();
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [payment, onPaid]);

  async function pay(event: FormEvent) {
    event.preventDefault();
    const normalized = normalizePhone(phone);
    const result = await action.run(() => api<{ payment: Payment }>(`/api/group-orders/${order.id}/pay`, {
      method: "POST", body: normalized && normalized !== user!.phone ? { phone: normalized } : {},
    }));
    if (result) setPayment(result.payment);
  }

  async function simulate(outcome: "succeeded" | "failed") {
    const result = await action.run(() => api<{ payment: Payment }>(`/api/payments/${payment!.id}/simulate`, {
      method: "POST", body: { outcome },
    }));
    if (result) {
      setPayment(result.payment);
      if (result.payment.status === "succeeded") onPaid();
    }
  }

  if (payment?.status === "succeeded") return <Alert kind="success">{t("orders.paymentSucceeded")}</Alert>;

  return (
    <Card title={t("orders.pay")}>
      {payment?.status === "pending" ? (
        <>
          <Alert kind="info">{t("orders.paymentPending")}</Alert>
          {import.meta.env.DEV && payment.provider === "mock" && (
            <div className="row">
              <span className="muted small">{t("orders.simulate")}</span>
              <Button variant="secondary" onClick={() => simulate("succeeded")}>{t("orders.simulateSuccess")}</Button>
              <Button variant="ghost" onClick={() => simulate("failed")}>{t("orders.simulateFail")}</Button>
            </div>
          )}
        </>
      ) : (
        <form className="form" onSubmit={pay}>
          {payment?.status === "failed" && (
            <Alert kind="error">{t("orders.paymentFailed", { reason: payment.failureReason ?? "" })}</Alert>
          )}
          <Field label={t("orders.payPhone")}>
            {(id) => <input id={id} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />}
          </Field>
          {order.paymentDueAt && <p className="small">{t("orders.paymentDue")}: {formatDateTime(order.paymentDueAt, language)}</p>}
          <Button type="submit" pending={action.pending}>{t("orders.payButton", { amount: formatRwf(amountDue, language) })}</Button>
        </form>
      )}
      {action.error && <Alert kind="error">{action.error}</Alert>}
    </Card>
  );
}

function JoinOrder({ order, onJoined }: { order: GroupOrder; onJoined: () => void }) {
  const { t, language } = useI18n();
  const [quantity, setQuantity] = useState("");
  const action = useAction();

  async function join(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api(`/api/group-orders/${order.id}/join`, { method: "POST", body: { quantity } }), { success: t("feedback.joined") });
    if (result) onJoined();
  }

  return (
    <Card title={t("orders.join")}>
      <p className="muted small">{t("orders.joinHelp")}</p>
      <p className="small">{t("orders.availableNow", { quantity: formatNumber(order.listingQuantityAvailable, language), unit: order.unit })}</p>
      <form className="form" onSubmit={join}>
        <Field label={t("orders.quantity", { unit: order.unit })}>
          {(id) => <input id={id} type="number" inputMode="decimal" min="0.001" step="0.001" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <Button type="submit" pending={action.pending}>{t("orders.join")}</Button>
      </form>
    </Card>
  );
}

/** Extra sections on an order page, added by other features (transport, ratings, messages). */
export const orderSections: Array<(props: { order: GroupOrder; reload: () => void }) => ReactNode> = [];

export function OrderDetailPage() {
  const { orderId } = useParams();
  const { t, language } = useI18n();
  const { user } = useAuth();
  const state = useApi<{ order: GroupOrder }>(`/api/group-orders/${orderId}`);
  const action = useAction();

  async function post(path: string, body?: unknown) {
    const result = await action.run(() => api(`/api/group-orders/${orderId}/${path}`, { method: "POST", body }), { success: t("feedback.saved") });
    if (result) state.reload();
  }

  return (
    <Page title={state.data ? state.data.order.cropName : t("orders.detailTitle")} back="/orders">
      <DataView state={state}>
        {({ order }) => {
          const isFarmer = user!.id === order.farmer.id;
          const isAdmin = user!.role === "admin";
          const mine = order.myParticipation;
          const canCancel = (isFarmer || isAdmin) && ["open", "awaiting_payment", "ready_for_pickup"].includes(order.status);
          return (
            <div className="stack">
              <Card title={<>{t("orders.summary")} <StatusBadge status={order.status} labelPrefix="orders.status" /></>}>
                <KeyValue items={[
                  [t("orders.price"), `${formatRwf(order.pricePerUnitRwf, language)} / ${order.unit}`],
                  [t("orders.participants"), t("orders.buyers", { count: order.participantCount })],
                  [t("market.field.quantity"), t("orders.total", {
                    quantity: formatNumber(order.totalQuantity, language), unit: order.unit, kg: formatNumber(order.totalWeightKg, language),
                  })],
                  [t("market.location"), t("orders.from", { name: order.farmer.fullName, district: order.farmer.pickupDistrict })],
                  [t("orders.hub"), [order.hub.name, order.hub.address, order.hub.sector, order.hub.district].filter(Boolean).join(", ")],
                  order.distanceKm ? [t("orders.distance"), `${formatNumber(order.distanceKm, language)} km`] : null,
                  order.transportCostRwf ? [t("orders.transportCost"), formatRwf(order.transportCostRwf, language)] : null,
                  order.closesAt && order.status === "open" ? [t("orders.closesLabel"), formatDate(order.closesAt, language)] : null,
                  order.cancelReason ? [t("orders.cancelReason"), order.cancelReason] : null,
                ]} />
                <p className="small"><Link to={`/market/listings/${order.listingId}`}>{t("orders.viewListing")}</Link></p>
              </Card>

              {mine && (
                <Card title={t("orders.myShare")}>
                  <KeyValue items={[
                    [t("market.field.quantity"), `${formatNumber(mine.quantity, language)} ${order.unit}`],
                    [t("orders.goods"), formatRwf(mine.goodsAmountRwf, language)],
                    mine.transportShareRwf !== null ? [t("orders.transportShare"), formatRwf(mine.transportShareRwf, language)] : null,
                    mine.amountDueRwf !== null ? [t("orders.amountDue"), formatRwf(mine.amountDueRwf, language)] : null,
                    [t("field.status"), <StatusBadge key="s" status={mine.status} labelPrefix="orders.participant" />],
                  ]} />
                  {order.status === "open" && <p className="muted small">{t("orders.waitingConfirm")}</p>}
                </Card>
              )}

              {mine?.deliveryCode && (
                <Card title={t("orders.deliveryCode")}>
                  <div className="code-box" aria-label={t("orders.deliveryCode")}>{mine.deliveryCode}</div>
                  <p className="small">{t("orders.deliveryCodeHelp")}</p>
                </Card>
              )}

              {mine && mine.status === "joined" && order.status === "awaiting_payment" && mine.amountDueRwf && (
                <PayShare order={order} amountDue={mine.amountDueRwf} onPaid={state.reload} />
              )}

              {user!.role === "customer" && !mine && order.status === "open" && <JoinOrder order={order} onJoined={state.reload} />}

              {order.participants && order.participants.length > 0 && (isFarmer || isAdmin) && (
                <Card title={t("orders.participants")}>
                  <div className="table-scroll">
                    <table className="table">
                      <thead>
                        <tr><th>{t("orders.participants")}</th><th>{t("market.field.quantity")}</th><th>{t("orders.goods")}</th><th>{t("field.status")}</th></tr>
                      </thead>
                      <tbody>
                        {order.participants.map((p) => (
                          <tr key={p.id}>
                            <td>{p.buyer.fullName}<br /><span className="muted small">{p.buyer.district}</span></td>
                            <td>{formatNumber(p.quantity, language)} {order.unit}</td>
                            <td>{formatRwf(p.goodsAmountRwf, language)}</td>
                            <td><StatusBadge status={p.status} labelPrefix="orders.participant" /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {action.error && <Alert kind="error">{action.error}</Alert>}
              <div className="row">
                {isFarmer && order.status === "open" && (
                  <Button onClick={() => post("confirm")} pending={action.pending}>{t("orders.confirm")}</Button>
                )}
                {mine?.status === "joined" && order.status === "open" && (
                  <Button variant="secondary" disabled={action.pending} onClick={() => window.confirm(t("orders.leaveConfirm")) && post("leave")}>
                    {t("orders.leave")}
                  </Button>
                )}
                {canCancel && (
                  <Button variant="danger" disabled={action.pending} onClick={() => {
                    const reason = window.prompt(t("orders.cancelPrompt"));
                    if (reason !== null) post("cancel", reason.trim() ? { reason: reason.trim() } : {});
                  }}>
                    {t("orders.cancel")}
                  </Button>
                )}
              </div>
              {isFarmer && order.status === "open" && <p className="muted small">{t("orders.confirmHelp")}</p>}

              {orderSections.map((Section, index) => <Section key={index} order={order} reload={state.reload} />)}
            </div>
          );
        }}
      </DataView>
    </Page>
  );
}
