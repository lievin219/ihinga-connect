import { useState, type FormEvent, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { Alert, Button, Card, DataView, Empty, Field, KeyValue, Page, StatusBadge, Tabs } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDate, formatNumber, formatRwf } from "../../lib/format";
import type { InputOrder } from "./types";
import "./messages";

function InputOrderCard({ order }: { order: InputOrder }) {
  const { t, language } = useI18n();
  return (
    <Card to={`/inputs/group-orders/${order.id}`} title={<>{order.product.name} <StatusBadge status={order.status} labelPrefix="inputs.status" /></>}>
      <p className="small">
        {t("inputs.total", { quantity: formatNumber(order.totalQuantity, language), unit: order.product.unit })}
        {" · "}{t("inputs.members", { count: order.memberCount })}
      </p>
      <p className="muted small">{order.seller.businessName}, {order.seller.district}</p>
      {order.status === "open" && order.pricing.quantityToBulk && (
        <p className="small">{t("inputs.toBulk", { quantity: formatNumber(order.pricing.quantityToBulk, language), unit: order.product.unit })}</p>
      )}
    </Card>
  );
}

export function InputOrdersPage() {
  const { t } = useI18n();
  const { hasRole } = useAuth();
  const isFarmer = hasRole("farmer");
  const [tab, setTab] = useState<"open" | "mine">(isFarmer ? "open" : "mine");
  const open = useApi<{ items: InputOrder[] }>(tab === "open" && isFarmer ? "/api/inputs/group-orders" : null, { limit: 50 });
  const mine = useApi<{ items: InputOrder[] }>(tab === "mine" ? "/api/inputs/group-orders/mine" : null);
  const state = tab === "open" && isFarmer ? open : mine;

  return (
    <Page title={t("inputs.ordersTitle")}>
      <p className="muted">{isFarmer ? t("inputs.ordersDescription") : t("inputs.sellerOrdersDescription")}</p>
      {isFarmer && (
        <Tabs value={tab} onChange={setTab} options={[
          { value: "open", label: t("inputs.openNearby") },
          { value: "mine", label: t("inputs.mine") },
        ]} />
      )}
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("inputs.noOrders")}</Empty> : (
          <div className="stack">{data.items.map((order) => <InputOrderCard key={order.id} order={order} />)}</div>
        )}
      </DataView>
    </Page>
  );
}

function JoinInputOrder({ order, onDone }: { order: InputOrder; onDone: () => void }) {
  const { t } = useI18n();
  const [quantity, setQuantity] = useState("");
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api(`/api/inputs/group-orders/${order.id}/join`, { method: "POST", body: { quantity } }), { success: t("feedback.joined") });
    if (result) onDone();
  }

  return (
    <Card title={t("inputs.join")}>
      <form className="form" onSubmit={submit}>
        <Field label={t("inputs.quantity", { unit: order.product.unit })}>
          {(id) => <input id={id} type="number" min="0.001" step="0.001" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <Button type="submit" pending={action.pending}>{t("inputs.join")}</Button>
      </form>
    </Card>
  );
}

/** Extra sections on an input order page (group messages). */
export const inputOrderSections: Array<(props: { order: InputOrder }) => ReactNode> = [];

export function InputOrderDetailPage() {
  const { orderId } = useParams();
  const { t, language } = useI18n();
  const { user } = useAuth();
  const state = useApi<{ order: InputOrder }>(`/api/inputs/group-orders/${orderId}`);
  const action = useAction();

  async function post(path: string, body?: unknown) {
    const result = await action.run(() => api(`/api/inputs/group-orders/${orderId}/${path}`, { method: "POST", body }), { success: t("feedback.saved") });
    if (result) state.reload();
  }

  return (
    <Page title={state.data?.order.product.name ?? t("inputs.orderTitle")} back="/inputs/group-orders">
      <DataView state={state}>
        {({ order }) => {
          const isSeller = order.seller.userId === user!.id;
          const mine = order.myMembership;
          const unit = order.product.unit;
          const { pricing } = order;
          return (
            <div className="stack">
              <Card title={<>{order.product.name} <StatusBadge status={order.status} labelPrefix="inputs.status" /></>}>
                <KeyValue items={[
                  [t("inputs.sellerTitle"), order.seller.businessName],
                  [t("inputs.collectAt"), [order.seller.address, order.seller.district].filter(Boolean).join(", ")],
                  [t("inputs.members", { count: order.memberCount }), t("inputs.total", { quantity: formatNumber(order.totalQuantity, language), unit })],
                  [t("inputs.regularPrice"), formatRwf(pricing.regularPriceRwf, language)],
                  pricing.bulkPriceRwf ? [t("inputs.bulkPrice"), `${formatRwf(pricing.bulkPriceRwf, language)} (≥ ${formatNumber(pricing.bulkMinQuantity, language)} ${unit})`] : null,
                  pricing.unitPriceRwf ? [t("inputs.unitPrice"), formatRwf(pricing.unitPriceRwf, language)] : null,
                  order.closesAt ? [t("inputs.closesAt"), formatDate(order.closesAt, language)] : null,
                  order.cancelReason ? [t("orders.cancelReason"), order.cancelReason] : null,
                ]} />
                {order.status === "open" && (pricing.bulkReached
                  ? <p className="small"><strong>✓ {t("inputs.bulkReached")}</strong></p>
                  : pricing.quantityToBulk && <p className="small">{t("inputs.toBulk", { quantity: formatNumber(pricing.quantityToBulk, language), unit })}</p>)}
              </Card>

              {mine && (
                <Card title={t("inputs.myQuantity")}>
                  <KeyValue items={[
                    [t("inputs.myQuantity"), `${formatNumber(mine.quantity, language)} ${unit}`],
                    mine.amountDueRwf ? [t("inputs.amountDue"), formatRwf(mine.amountDueRwf, language)] : null,
                    [t("field.status"), <StatusBadge key="s" status={mine.status} labelPrefix="inputs.member" />],
                  ]} />
                </Card>
              )}

              {user!.role === "farmer" && !mine && order.status === "open" && <JoinInputOrder order={order} onDone={state.reload} />}

              {order.members && (
                <Card title={t("inputs.memberList")}>
                  <div className="stack">
                    {order.members.map((member) => (
                      <div key={member.id} className="row-between">
                        <span>{member.fullName} · {formatNumber(member.quantity, language)} {unit}</span>
                        {member.status === "collected" ? <StatusBadge status="collected" labelPrefix="inputs.member" /> : (
                          isSeller && order.status === "ready" && (
                            <Button variant="secondary" disabled={action.pending} onClick={() => post(`members/${member.id}/collected`)}>{t("inputs.collected")}</Button>
                          )
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {action.error && <Alert kind="error">{action.error}</Alert>}
              <div className="row">
                {isSeller && order.status === "open" && <Button onClick={() => post("confirm")} pending={action.pending}>{t("inputs.confirm")}</Button>}
                {isSeller && order.status === "confirmed" && <Button onClick={() => post("ready")} pending={action.pending}>{t("inputs.ready")}</Button>}
                {mine?.status === "joined" && order.status === "open" && (
                  <Button variant="secondary" disabled={action.pending} onClick={() => post("leave")}>{t("inputs.leave")}</Button>
                )}
                {isSeller && ["open", "confirmed", "ready"].includes(order.status) && (
                  <Button variant="danger" disabled={action.pending} onClick={() => {
                    const reason = window.prompt(t("inputs.cancelPrompt"));
                    if (reason !== null) post("cancel", reason.trim() ? { reason: reason.trim() } : {});
                  }}>{t("inputs.cancel")}</Button>
                )}
              </div>
              {isSeller && order.status === "open" && <p className="muted small">{t("inputs.confirmHelp")}</p>}
              {isSeller && order.status === "confirmed" && <p className="muted small">{t("inputs.readyHelp")}</p>}

              {inputOrderSections.map((Section, index) => <Section key={index} order={order} />)}
            </div>
          );
        }}
      </DataView>
    </Page>
  );
}
