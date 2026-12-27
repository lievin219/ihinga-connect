import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { Card, DataView, Empty, Page, StatusBadge, Tabs } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { registerMessages, useI18n } from "../../i18n";
import { formatDateTime, formatRwf } from "../../lib/format";
import type { Payment } from "../orders/types";

registerMessages({
  en: {
    "payments.title": "Payments",
    "payments.description": "Money you paid and money paid to you.",
    "payments.paid": "I paid",
    "payments.received": "Paid to me",
    "payments.noPayments": "No payments yet.",
    "payments.noPayouts": "No money received yet. Farmers and drivers are paid after delivery is confirmed.",
    "payments.kind.sale_proceeds": "Harvest sale",
    "payments.kind.transport_fee": "Transport fee",
    "payments.kind.refund": "Refund",
    "payments.to": "To {phone}",
    "payments.from": "From {phone}",
    "payments.viewOrder": "View order",
    "payments.escrow": "Buyers' money is held by Ihinga until delivery is confirmed, then paid to the farmer and driver.",
  },
  rw: {
    "payments.title": "Ubwishyu",
    "payments.description": "Amafaranga wishyuye n'ayo wishyuwe.",
    "payments.paid": "Ayo nishyuye",
    "payments.received": "Ayo nishyuwe",
    "payments.noPayments": "Nta bwishyu buraba.",
    "payments.noPayouts": "Nta mafaranga urakira. Abahinzi n'abashoferi bishyurwa nyuma yo kwemeza ko ibicuruzwa byagejejwe.",
    "payments.kind.sale_proceeds": "Igurisha ry'umusaruro",
    "payments.kind.transport_fee": "Igiciro cy'ubwikorezi",
    "payments.kind.refund": "Gusubizwa amafaranga",
    "payments.to": "Kuri {phone}",
    "payments.from": "Kuva kuri {phone}",
    "payments.viewOrder": "Reba komande",
    "payments.escrow": "Amafaranga y'abaguzi abikwa na Ihinga kugeza byemejwe ko ibicuruzwa byagejejwe, hanyuma agahabwa umuhinzi n'umushoferi.",
  },
});

export interface Payout {
  id: string;
  amountRwf: string;
  kind: string;
  purpose: string;
  referenceId: string;
  status: "pending" | "succeeded" | "failed";
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
}

function orderLink(purpose: string, referenceId: string) {
  return purpose === "group_order" ? `/orders/${referenceId}` : null;
}

function PaymentList() {
  const { t, language } = useI18n();
  const state = useApi<{ items: Payment[] }>("/api/payments/mine", { limit: 50 });
  return (
    <DataView state={state}>
      {(data) => data.items.length === 0 ? <Empty>{t("payments.noPayments")}</Empty> : (
        <div className="stack">
          {data.items.map((payment) => {
            const link = orderLink(payment.purpose, payment.referenceId);
            return (
              <Card key={payment.id} title={<>{formatRwf(payment.amountRwf, language)} <StatusBadge status={payment.status} /></>}>
                <p className="small muted">{t("payments.from", { phone: payment.phone })} · {formatDateTime(payment.createdAt, language)}</p>
                {payment.failureReason && <p className="small">{payment.failureReason}</p>}
                {link && <Link to={link} className="small">{t("payments.viewOrder")}</Link>}
              </Card>
            );
          })}
        </div>
      )}
    </DataView>
  );
}

function PayoutList() {
  const { t, language } = useI18n();
  const state = useApi<{ items: Payout[] }>("/api/payments/payouts/mine", { limit: 50 });
  return (
    <DataView state={state}>
      {(data) => data.items.length === 0 ? <Empty>{t("payments.noPayouts")}</Empty> : (
        <div className="stack">
          {data.items.map((payout) => {
            const link = orderLink(payout.purpose, payout.referenceId);
            const kindKey = `payments.kind.${payout.kind}`;
            const kind = t(kindKey);
            return (
              <Card key={payout.id} title={<>{formatRwf(payout.amountRwf, language)} <StatusBadge status={payout.status} /></>}>
                <p className="small">{kind === kindKey ? payout.kind.replace(/_/g, " ") : kind} · {formatDateTime(payout.createdAt, language)}</p>
                {link && <Link to={link} className="small">{t("payments.viewOrder")}</Link>}
              </Card>
            );
          })}
        </div>
      )}
    </DataView>
  );
}

export function PaymentsPage() {
  const { t } = useI18n();
  const { hasRole } = useAuth();
  const receives = hasRole("farmer", "driver");
  const [tab, setTab] = useState<"paid" | "received">(receives ? "received" : "paid");
  return (
    <Page title={t("payments.title")}>
      <p className="muted small">{t("payments.escrow")}</p>
      <Tabs value={tab} onChange={setTab} options={[
        { value: "received", label: t("payments.received") },
        { value: "paid", label: t("payments.paid") },
      ]} />
      {tab === "paid" ? <PaymentList /> : <PayoutList />}
    </Page>
  );
}
