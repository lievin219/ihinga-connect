import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { Alert, Button, Card, DataView, Empty, Field, KeyValue, Page, StatusBadge } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDate, formatDateTime, formatRwf } from "../../lib/format";
import type { Listing } from "../market/types";
import type { GroupOrder } from "../orders/types";
import type { TransportJob } from "../transport/types";
import "./messages";

export const DISPUTE_CATEGORIES = ["quality", "missing_quantity", "damage", "delay", "loss", "payment", "other"] as const;

export interface Dispute {
  id: string;
  groupOrderId: string;
  cropName: string;
  openedBy: { id: string; fullName: string };
  againstUserId: string | null;
  category: (typeof DISPUTE_CATEGORIES)[number];
  description: string;
  status: "open" | "under_review" | "resolved" | "rejected";
  resolutionNote: string | null;
  refund: { userId: string; amountRwf: string } | null;
  resolvedAt: string | null;
  createdAt: string;
}

interface Rating {
  id: string;
  rater: { id: string; fullName: string };
  rateeId: string;
  rateeRole: string;
  score: number;
  comment: string | null;
  createdAt: string;
}

interface TrustRecord {
  user: { id: string; fullName: string; district: string; role: string; memberSince: string };
  ratings: Record<string, { count: number; average: string }>;
  asFarmer: { ordersDelivered: number; ordersCancelledAfterConfirming: number };
  asBuyer: { ordersPaid: number; ordersLeftUnpaid: number };
  asDriver: { deliveries: number; onTimeDeliveries: number; missedPickups?: number; lateWithdrawals?: number };
  disputesUpheldAgainst: number;
  recentReviews: Rating[];
}

export function DisputeCard({ dispute, to }: { dispute: Dispute; to: string }) {
  const { t, language } = useI18n();
  return (
    <Card to={to} title={<>{t(`trust.category.${dispute.category}`)} <StatusBadge status={dispute.status} labelPrefix="trust.status" /></>}>
      <p className="small">{dispute.cropName} · {formatDate(dispute.createdAt, language)}</p>
      <p className="muted small">{t("trust.openedBy", { name: dispute.openedBy.fullName })}</p>
    </Card>
  );
}

export function MyDisputesPage() {
  const { t } = useI18n();
  const state = useApi<{ items: Dispute[] }>("/api/trust/disputes/mine");
  return (
    <Page title={t("trust.disputesTitle")}>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("trust.noDisputes")}</Empty> : (
          <div className="stack">{data.items.map((d) => <DisputeCard key={d.id} dispute={d} to={`/disputes/${d.id}`} />)}</div>
        )}
      </DataView>
    </Page>
  );
}

export function DisputeDetails({ dispute }: { dispute: Dispute }) {
  const { t, language } = useI18n();
  return (
    <Card title={<>{t(`trust.category.${dispute.category}`)} <StatusBadge status={dispute.status} labelPrefix="trust.status" /></>}>
      <p>{dispute.description}</p>
      <KeyValue items={[
        [t("trust.order"), <Link key="o" to={`/orders/${dispute.groupOrderId}`}>{dispute.cropName}</Link>],
        [t("trust.reportedBy"), dispute.openedBy.fullName],
        [t("market.col.date"), formatDateTime(dispute.createdAt, language)],
        dispute.resolutionNote ? [t("trust.resolution"), dispute.resolutionNote] : null,
        dispute.refund ? [t("trust.refund"), formatRwf(dispute.refund.amountRwf, language)] : null,
      ]} />
    </Card>
  );
}

export function DisputeDetailPage() {
  const { disputeId } = useParams();
  const { t } = useI18n();
  const state = useApi<{ dispute: Dispute }>(`/api/trust/disputes/${disputeId}`);
  return (
    <Page title={t("trust.disputeTitle")} back="/disputes">
      <DataView state={state}>{({ dispute }) => <DisputeDetails dispute={dispute} />}</DataView>
    </Page>
  );
}

function Stars({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const { t } = useI18n();
  return (
    <div className="stars" role="radiogroup" aria-label={t("trust.score")}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={t("trust.stars", { count: star })}
          className={star <= value ? "star on" : "star"}
          onClick={() => onChange(star)}
        >
          ★
        </button>
      ))}
    </div>
  );
}

interface Member {
  id: string;
  fullName: string;
}

/** Everyone in an order the current user could rate or name in a dispute. */
function useOrderMembers(order: GroupOrder) {
  const { user } = useAuth();
  const delivered = ["ready_for_pickup", "in_transit", "delivered"].includes(order.status);
  const transport = useApi<{ job: TransportJob }>(delivered ? `/api/transport/orders/${order.id}` : null);
  const members: Member[] = [{ id: order.farmer.id, fullName: order.farmer.fullName }];
  for (const participant of order.participants ?? []) {
    if (["joined", "paid"].includes(participant.status)) {
      members.push({ id: participant.buyer.id, fullName: participant.buyer.fullName });
    }
  }
  const driver = transport.data?.job.driver;
  if (driver) members.push({ id: driver.id, fullName: driver.fullName });
  return members.filter((member, index) => member.id !== user!.id && members.findIndex((m) => m.id === member.id) === index);
}

function RateOrder({ order, members }: { order: GroupOrder; members: Member[] }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const ratings = useApi<{ items: Rating[] }>(`/api/trust/orders/${order.id}/ratings`);
  const [rateeId, setRateeId] = useState("");
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [done, setDone] = useState(false);
  const action = useAction();
  const mine = ratings.data?.items.filter((rating) => rating.rater.id === user!.id) ?? [];
  const remaining = members.filter((member) => !mine.some((rating) => rating.rateeId === member.id));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api(`/api/trust/orders/${order.id}/ratings`, {
      method: "POST", body: { rateeId, score, comment: comment.trim() || undefined },
    }));
    if (result) {
      setRateeId("");
      setScore(0);
      setComment("");
      setDone(true);
      ratings.reload();
    }
  }

  return (
    <Card title={t("trust.rateTitle")}>
      <p className="muted small">{t("trust.rateHelp")}</p>
      {mine.map((rating) => (
        <p key={rating.id} className="small">
          {t("trust.alreadyRated", { name: members.find((m) => m.id === rating.rateeId)?.fullName ?? "", score: rating.score })}
        </p>
      ))}
      {done && <Alert kind="success">{t("trust.rated")}</Alert>}
      {remaining.length > 0 && (
        <form className="form" onSubmit={submit}>
          <Field label={t("trust.person")}>
            {(id) => (
              <select id={id} value={rateeId} onChange={(e) => setRateeId(e.target.value)} required>
                <option value="">–</option>
                {remaining.map((member) => <option key={member.id} value={member.id}>{member.fullName}</option>)}
              </select>
            )}
          </Field>
          <Stars value={score} onChange={setScore} />
          <Field label={t("trust.comment")}>
            {(id) => <textarea id={id} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />}
          </Field>
          {action.error && <Alert kind="error">{action.error}</Alert>}
          <Button type="submit" pending={action.pending} disabled={!rateeId || score === 0}>{t("trust.rate")}</Button>
        </form>
      )}
    </Card>
  );
}

function ReportProblem({ order, members }: { order: GroupOrder; members: Member[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<string>("quality");
  const [description, setDescription] = useState("");
  const [againstUserId, setAgainstUserId] = useState("");
  const [created, setCreated] = useState<Dispute | null>(null);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api<{ dispute: Dispute }>(`/api/trust/orders/${order.id}/disputes`, {
      method: "POST", body: { category, description: description.trim(), againstUserId: againstUserId || undefined },
    }));
    if (result) setCreated(result.dispute);
  }

  if (created) {
    return <Alert kind="success">{t("trust.reported")} <Link to={`/disputes/${created.id}`}>{t("trust.disputeTitle")}</Link></Alert>;
  }
  if (!open) {
    return <Button variant="ghost" onClick={() => setOpen(true)}>{t("trust.reportProblem")}</Button>;
  }
  return (
    <Card title={t("trust.reportProblem")}>
      <p className="muted small">{t("trust.reportHelp")}</p>
      <form className="form" onSubmit={submit}>
        <Field label={t("trust.category")}>
          {(id) => (
            <select id={id} value={category} onChange={(e) => setCategory(e.target.value)}>
              {DISPUTE_CATEGORIES.map((c) => <option key={c} value={c}>{t(`trust.category.${c}`)}</option>)}
            </select>
          )}
        </Field>
        <Field label={t("trust.description")}>
          {(id) => <textarea id={id} value={description} onChange={(e) => setDescription(e.target.value)} minLength={10} maxLength={2000} required />}
        </Field>
        <Field label={t("trust.against")}>
          {(id) => (
            <select id={id} value={againstUserId} onChange={(e) => setAgainstUserId(e.target.value)}>
              <option value="">{t("trust.nobody")}</option>
              {members.map((member) => <option key={member.id} value={member.id}>{member.fullName}</option>)}
            </select>
          )}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <div className="row">
          <Button type="submit" pending={action.pending}>{t("action.submit")}</Button>
          <Button variant="ghost" onClick={() => setOpen(false)}>{t("action.cancel")}</Button>
        </div>
      </form>
    </Card>
  );
}

/** On an order page: ratings after delivery and problem reports once the order is confirmed. */
export function OrderTrustSection({ order }: { order: GroupOrder }) {
  const { user } = useAuth();
  const members = useOrderMembers(order);
  const isMember = user!.id === order.farmer.id || Boolean(order.myParticipation);
  if (!isMember || ["open", "cancelled"].includes(order.status)) return null;
  return (
    <>
      {order.status === "delivered" && <RateOrder order={order} members={members} />}
      <ReportProblem order={order} members={members} />
    </>
  );
}

export function TrustRecordPage() {
  const { userId } = useParams();
  const { t, language } = useI18n();
  const state = useApi<TrustRecord>(`/api/trust/users/${userId}`);
  return (
    <Page title={state.data?.user.fullName ?? t("trust.recordTitle")} back>
      <DataView state={state}>
        {(record) => (
          <div className="stack">
            <p className="muted">{t(`role.${record.user.role}`)} · {record.user.district} · {t("trust.memberSince")} {formatDate(record.user.memberSince, language)}</p>
            <div className="stat-grid">
              {Object.entries(record.ratings).map(([role, value]) => (
                <div className="stat" key={role}>
                  <strong>★ {Number(value.average).toFixed(1)}</strong>
                  <span>{t("trust.averageAs", { role: t(`trust.role.${role}`) })} · {t("trust.ratingValue", { average: Number(value.average).toFixed(1), count: value.count })}</span>
                </div>
              ))}
            </div>
            <Card>
              <KeyValue items={[
                record.asFarmer.ordersDelivered || record.user.role === "farmer" ? [t("trust.ordersDelivered"), record.asFarmer.ordersDelivered] : null,
                record.asFarmer.ordersCancelledAfterConfirming ? [t("trust.cancelledAfterConfirming"), record.asFarmer.ordersCancelledAfterConfirming] : null,
                record.asBuyer.ordersPaid || record.user.role === "customer" ? [t("trust.ordersPaid"), record.asBuyer.ordersPaid] : null,
                record.asBuyer.ordersLeftUnpaid ? [t("trust.leftUnpaid"), record.asBuyer.ordersLeftUnpaid] : null,
                record.asDriver.deliveries || record.user.role === "driver" ? [t("trust.deliveries"), record.asDriver.deliveries] : null,
                record.asDriver.deliveries ? [t("trust.onTime"), record.asDriver.onTimeDeliveries] : null,
                record.asDriver.missedPickups ? [t("trust.missedPickups"), record.asDriver.missedPickups] : null,
                record.asDriver.lateWithdrawals ? [t("trust.lateWithdrawals"), record.asDriver.lateWithdrawals] : null,
                [t("trust.upheld"), record.disputesUpheldAgainst],
              ]} />
            </Card>
            <h2>{t("trust.reviews")}</h2>
            {record.recentReviews.length === 0 ? <Empty /> : record.recentReviews.map((review) => (
              <Card key={review.id}>
                <p><strong>{"★".repeat(review.score)}</strong> <span className="muted small">{review.rater.fullName} · {formatDate(review.createdAt, language)}</span></p>
                <p>{review.comment}</p>
              </Card>
            ))}
          </div>
        )}
      </DataView>
    </Page>
  );
}

/** On a listing page: link to the farmer's trust record. */
export function ListingTrustLink({ listing }: { listing: Listing }) {
  const { t } = useI18n();
  return <Link to={`/people/${listing.farmer.id}`} className="small">{t("trust.viewRecord", { name: listing.farmer.fullName })}</Link>;
}
