import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { api, type Role } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Card, DataView, Empty, Field, KeyValue, Page, StatusBadge, Tabs } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDateTime, formatNumber, formatRwf } from "../../lib/format";
import { normalizePhone } from "../../lib/phone";
import { SIGNED_IN } from "../../nav";
import "../auth/messages";
import "../verify/messages";
import "../trust/messages";
import "../orders/messages";
import "../payments/PaymentsPage";
import "./messages";

// ---- Overview ----

export interface Overview {
  activeUsersByRole: Record<string, number>;
  groupOrdersByStatus: Record<string, number>;
  last30Days: { goodsDeliveredRwf: string | number; transportDeliveredRwf: string | number };
  escrow: { collectedRwf: number; paidOutRwf: number; heldRwf: number; platformFundedRefundsRwf: number };
  queues: Record<string, number>;
}

/** Where an admin goes to clear each queue. Queues without a page are shown but not linked. */
const QUEUE_LINKS: Record<string, string | undefined> = {
  drivers_pending: "/admin/drivers",
  sellers_pending: "/admin/sellers",
  disputes_open: "/admin/disputes",
  counterfeit_reports_open: "/verify/reports",
  questions_waiting: "/advice/questions",
  articles_to_review: "/advice/manage",
  payouts_failed: "/admin/payments",
};

const SECTIONS = [
  { to: "/admin/drivers", key: "admin.drivers" },
  { to: "/admin/sellers", key: "admin.sellers" },
  { to: "/admin/disputes", key: "admin.disputes" },
  { to: "/admin/users", key: "admin.users" },
  { to: "/admin/payments", key: "admin.payments" },
  { to: "/admin/hubs", key: "admin.hubs" },
  { to: "/admin/actions", key: "admin.actions" },
  { to: "/stats", key: "admin.stats" },
];

function Stat({ value, label, to }: { value: string; label: string; to?: string }) {
  const body = <><strong>{value}</strong><span>{label}</span></>;
  return to ? <Link className="stat" to={to}>{body}</Link> : <div className="stat">{body}</div>;
}

export function AdminOverviewPage() {
  const { t, language } = useI18n();
  const state = useApi<Overview>("/api/admin/overview");
  return (
    <Page title={t("admin.title")}>
      <DataView state={state}>
        {(data) => (
          <div className="stack">
            <section>
              <h2>{t("admin.queues")}</h2>
              <div className="stat-grid">
                {Object.entries(data.queues).map(([key, count]) => (
                  <Stat key={key} value={formatNumber(count, language)} label={t(`admin.queue.${key}`)} to={QUEUE_LINKS[key]} />
                ))}
              </div>
            </section>
            <Card title={t("admin.escrow")}>
              <KeyValue items={[
                [t("admin.collected"), formatRwf(data.escrow.collectedRwf, language)],
                [t("admin.paidOut"), formatRwf(data.escrow.paidOutRwf, language)],
                [t("admin.held"), <strong>{formatRwf(data.escrow.heldRwf, language)}</strong>],
                [t("admin.platformRefunds"), formatRwf(data.escrow.platformFundedRefundsRwf, language)],
              ]} />
            </Card>
            <Card title={t("admin.last30Days")}>
              <KeyValue items={[
                [t("admin.goods"), formatRwf(data.last30Days.goodsDeliveredRwf, language)],
                [t("admin.transport"), formatRwf(data.last30Days.transportDeliveredRwf, language)],
              ]} />
            </Card>
            <Card title={t("admin.activeUsers")}>
              <KeyValue items={SIGNED_IN.map((role) => [t(`role.${role}`), formatNumber(data.activeUsersByRole[role] ?? 0, language)])} />
            </Card>
            <Card title={t("admin.ordersByStatus")}>
              {Object.keys(data.groupOrdersByStatus).length === 0 ? <Empty /> : (
                <KeyValue items={Object.entries(data.groupOrdersByStatus).map(([status, count]) => [t(`orders.status.${status}`), formatNumber(count, language)])} />
              )}
            </Card>
            <Card title={t("admin.sections")}>
              <div className="tile-grid">
                {SECTIONS.map((section) => <Link key={section.to} className="tile" to={section.to}>{t(section.key)}</Link>)}
              </div>
            </Card>
          </div>
        )}
      </DataView>
    </Page>
  );
}

// ---- Users ----

interface AdminUser {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  district: string | null;
  role: Role;
  isActive: boolean;
  emailVerified: boolean;
  createdAt: string;
}

function UserCard({ user, onChange }: { user: AdminUser; onChange: () => void }) {
  const { t, language } = useI18n();
  const [reason, setReason] = useState("");
  const [open, setOpen] = useState(false);
  const action = useAction();

  async function save(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(async () => { await api(`/api/admin/users/${user.id}`, { method: "PATCH", body: { isActive: !user.isActive, reason: reason.trim() || undefined } }); return true; }, { success: t("feedback.saved") });
    if (result) {
      setOpen(false);
      setReason("");
      onChange();
    }
  }

  return (
    <Card title={<>{user.fullName} <span className={`badge ${user.isActive ? "badge-open" : "badge-cancelled"}`}>{t(user.isActive ? "admin.active" : "admin.inactive")}</span></>}>
      <p className="small">
        {t(`role.${user.role}`)} · {user.phone}{user.email && <> · {user.email}</>}{user.district && <> · {user.district}</>}
      </p>
      <p className="muted small">
        {formatDateTime(user.createdAt, language)}
        {user.email && !user.emailVerified && <> · {t("admin.unverified")}</>}
      </p>
      <Link className="small" to={`/people/${user.id}`}>{t("trust.recordTitle")}</Link>
      {open ? (
        <form className="form" onSubmit={save}>
          <Field label={t("admin.reason")}>
            {(id) => <input id={id} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} required={user.isActive} />}
          </Field>
          {action.error && <Alert kind="error">{action.error}</Alert>}
          <div className="row">
            <Button type="submit" variant={user.isActive ? "danger" : "primary"} pending={action.pending}>
              {t(user.isActive ? "admin.deactivate" : "admin.reactivate")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t("action.cancel")}</Button>
          </div>
        </form>
      ) : (
        <div className="row">
          <Button variant={user.isActive ? "secondary" : "primary"} onClick={() => setOpen(true)}>
            {t(user.isActive ? "admin.deactivate" : "admin.reactivate")}
          </Button>
        </div>
      )}
    </Card>
  );
}

const STAFF_ROLES: Role[] = ["agronomist", "government_agent", "government", "admin"];

function InviteStaff() {
  const { t } = useI18n();
  const empty = { fullName: "", phone: "", email: "", district: "", role: "agronomist" as Role };
  const [form, setForm] = useState(empty);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const action = useAction();
  const set = (key: keyof typeof empty) => (value: string) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSent(null);
    const phone = normalizePhone(form.phone);
    setPhoneError(phone ? null : t("auth.phoneInvalid"));
    if (!phone) return;
    const result = await action.run(() => api("/api/auth/admin/users", {
      method: "POST",
      body: { fullName: form.fullName.trim(), phone, email: form.email.trim(), district: form.district, role: form.role },
    }));
    if (result) {
      setSent(form.email.trim());
      setForm(empty);
    }
  }

  return (
    <Card title={t("admin.invite")}>
      <p className="muted small">{t("admin.inviteDescription")}</p>
      <form className="form" onSubmit={submit}>
        <Field label={t("auth.fullName")}>
          {(id) => <input id={id} value={form.fullName} onChange={(e) => set("fullName")(e.target.value)} required />}
        </Field>
        <Field label={t("field.phone")} error={phoneError}>
          {(id) => <input id={id} type="tel" inputMode="tel" value={form.phone} onChange={(e) => set("phone")(e.target.value)} required />}
        </Field>
        <Field label={t("auth.email")}>
          {(id) => <input id={id} type="email" value={form.email} onChange={(e) => set("email")(e.target.value)} required />}
        </Field>
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={form.district} onChange={set("district")} required />}
        </Field>
        <Field label={t("auth.role")}>
          {(id) => (
            <select id={id} value={form.role} onChange={(e) => set("role")(e.target.value)}>
              {STAFF_ROLES.map((role) => <option key={role} value={role}>{t(`role.${role}`)}</option>)}
            </select>
          )}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        {sent && <Alert kind="success">{t("admin.inviteSent", { email: sent })}</Alert>}
        <Button type="submit" pending={action.pending}>{t("admin.invite")}</Button>
      </form>
    </Card>
  );
}

export function AdminUsersPage() {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [active, setActive] = useState("");
  const [limit, setLimit] = useState(30);
  const state = useApi<{ items: AdminUser[] }>("/api/admin/users", { search: query || undefined, role: role || undefined, active: active || undefined, limit });

  return (
    <Page title={t("admin.users")} back="/admin">
      <form className="filters" onSubmit={(event) => { event.preventDefault(); setQuery(search.trim()); setLimit(30); }}>
        <Field label={t("admin.search")}>
          {(id) => <input id={id} type="search" value={search} onChange={(e) => setSearch(e.target.value)} />}
        </Field>
        <Field label={t("auth.role")}>
          {(id) => (
            <select id={id} value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="">{t("admin.anyRole")}</option>
              {SIGNED_IN.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
            </select>
          )}
        </Field>
        <Field label={t("field.status")}>
          {(id) => (
            <select id={id} value={active} onChange={(e) => setActive(e.target.value)}>
              <option value="">{t("admin.anyState")}</option>
              <option value="true">{t("admin.active")}</option>
              <option value="false">{t("admin.inactive")}</option>
            </select>
          )}
        </Field>
        <Button type="submit" variant="secondary">{t("action.search")}</Button>
      </form>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("admin.noUsers")}</Empty> : (
          <div className="stack">
            {data.items.map((user) => <UserCard key={user.id} user={user} onChange={state.reload} />)}
            {data.items.length >= limit && <Button variant="ghost" onClick={() => setLimit(limit + 30)}>{t("action.loadMore")}</Button>}
          </div>
        )}
      </DataView>
      <InviteStaff />
    </Page>
  );
}

// ---- Payments ----

interface AdminPayment {
  id: string;
  amountRwf: string;
  phone?: string;
  purpose: string;
  referenceId: string | null;
  status: "pending" | "succeeded" | "failed";
  failureReason: string | null;
  createdAt: string;
  kind?: string;
  attempts?: number;
}

function referenceLink(item: AdminPayment) {
  return item.purpose === "group_order" && item.referenceId ? `/orders/${item.referenceId}` : null;
}

function PaymentRow({ item, payout, onChange }: { item: AdminPayment; payout: boolean; onChange: () => void }) {
  const { t, language } = useI18n();
  const action = useAction();
  const link = referenceLink(item);
  async function retry() {
    const result = await action.run(() => api(`/api/payments/payouts/${item.id}/retry`, { method: "POST" }), { success: t("feedback.done") });
    if (result) onChange();
  }
  return (
    <Card title={<>{formatRwf(item.amountRwf, language)} <StatusBadge status={item.status} labelPrefix="status" /></>}>
      <p className="small">
        {payout && item.kind ? t(`payments.kind.${item.kind}`) : item.phone}
        {" · "}{formatDateTime(item.createdAt, language)}
        {payout && item.attempts !== undefined && <> · {t("admin.attempts", { count: item.attempts })}</>}
      </p>
      {item.failureReason && <p className="small error-text">{item.failureReason}</p>}
      {link && <Link className="small" to={link}>{t("admin.openOrder")}</Link>}
      {action.error && <Alert kind="error">{action.error}</Alert>}
      {payout && item.status === "failed" && (
        <div className="row"><Button variant="secondary" onClick={retry} pending={action.pending}>{t("admin.retry")}</Button></div>
      )}
    </Card>
  );
}

export function AdminPaymentsPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"payouts" | "payments">("payouts");
  const [status, setStatus] = useState("failed");
  const state = useApi<{ items: AdminPayment[] }>(`/api/admin/${tab}`, { status: status || undefined, limit: 50 });
  return (
    <Page title={t("admin.payments")} back="/admin">
      <Tabs value={tab} onChange={setTab} options={[
        { value: "payouts", label: t("admin.payoutsOut") },
        { value: "payments", label: t("admin.paymentsIn") },
      ]} />
      <div className="filters">
        <Field label={t("field.status")}>
          {(id) => (
            <select id={id} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">{t("admin.anyStatus")}</option>
              {["pending", "succeeded", "failed"].map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
            </select>
          )}
        </Field>
      </div>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("admin.noPayments")}</Empty> : (
          <div className="stack">
            {data.items.map((item) => <PaymentRow key={item.id} item={item} payout={tab === "payouts"} onChange={state.reload} />)}
          </div>
        )}
      </DataView>
    </Page>
  );
}

// ---- Admin log ----

interface AdminAction {
  id: string;
  admin: { id: string; fullName: string };
  action: string;
  targetType: string;
  targetId: string;
  details: { reason?: string | null; note?: string | null } | null;
  createdAt: string;
}

function RestoreListing({ listingId, onDone }: { listingId: string; onDone: () => void }) {
  const { t } = useI18n();
  const action = useAction();
  async function restore() {
    const result = await action.run(async () => { await api(`/api/admin/listings/${listingId}`, { method: "PATCH", body: { isAvailable: true } }); return true; }, { success: t("feedback.saved") });
    if (result) onDone();
  }
  return (
    <>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <Button variant="secondary" onClick={restore} pending={action.pending}>{t("admin.restoreListing")}</Button>
    </>
  );
}

export function AdminActionsPage() {
  const { t, language } = useI18n();
  const [limit, setLimit] = useState(50);
  const state = useApi<{ items: AdminAction[] }>("/api/admin/actions", { limit });
  const restored = new Set(state.data?.items.filter((a) => a.action === "listing.restored").map((a) => a.targetId) ?? []);
  return (
    <Page title={t("admin.actions")} back="/admin">
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("admin.noActions")}</Empty> : (
          <div className="stack">
            {data.items.map((item, index) => {
              // Only offer a restore on the latest action for a listing that is still hidden.
              const latestForTarget = data.items.findIndex((other) => other.targetId === item.targetId) === index;
              const note = item.details?.reason ?? item.details?.note;
              return (
                <Card key={item.id}>
                  <p><strong>{t(`admin.action.${item.action}`)}</strong></p>
                  <p className="muted small">{item.admin.fullName} · {formatDateTime(item.createdAt, language)}</p>
                  {note && <p className="small">{note}</p>}
                  {item.targetType === "user" && <Link className="small" to={`/people/${item.targetId}`}>{t("trust.recordTitle")}</Link>}
                  {item.action === "listing.hidden" && latestForTarget && !restored.has(item.targetId) && (
                    <RestoreListing listingId={item.targetId} onDone={state.reload} />
                  )}
                </Card>
              );
            })}
            {data.items.length >= limit && <Button variant="ghost" onClick={() => setLimit(limit + 50)}>{t("action.loadMore")}</Button>}
          </div>
        )}
      </DataView>
    </Page>
  );
}

// ---- Hide a listing (shown on the listing page to admins) ----

export function HideListingAction({ listing }: { listing: { id: string; isAvailable: boolean } }) {
  const { user } = useAuth();
  return user?.role === "admin" ? <HideListing listing={listing} /> : null;
}

function HideListing({ listing }: { listing: { id: string; isAvailable: boolean } }) {
  const { t } = useI18n();
  const [note, setNote] = useState("");
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const action = useAction();

  async function hide(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(async () => { await api(`/api/admin/listings/${listing.id}`, { method: "PATCH", body: { isAvailable: false, note: note.trim() || undefined } }); return true; });
    if (result) setDone(true);
  }

  if (done) return <Alert kind="success">{t("admin.listingHidden")}</Alert>;
  if (!listing.isAvailable) return null;
  if (!open) return <Button variant="ghost" onClick={() => setOpen(true)}>{t("admin.hideListing")}</Button>;
  return (
    <Card title={t("admin.hideListing")}>
      <form className="form" onSubmit={hide}>
        <Field label={t("admin.reason")} hint={t("admin.hideListingHint")}>
          {(id) => <input id={id} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} required />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <div className="row">
          <Button type="submit" variant="danger" pending={action.pending}>{t("admin.hideListing")}</Button>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>{t("action.cancel")}</Button>
        </div>
      </form>
    </Card>
  );
}

// ---- Statistics (admin and government) ----

interface Stats {
  farmersByDistrict: Array<{ district: string | null; count: number }>;
  availableByCrop: Array<{ crop: string; listings: number; available_kg: string | null }>;
  deliveredLast90DaysByCrop: Array<{ crop: string; orders: number; delivered_kg: string; value_rwf: string }>;
  counterfeitReportsLast90Days: Array<{ district: string | null; status: string; count: number }>;
  productChecksLast90Days: Record<string, number>;
}

function Table({ headers, rows }: { headers: string[]; rows: Array<Array<string | number>> }) {
  if (rows.length === 0) return <Empty />;
  return (
    <div className="table-scroll">
      <table className="table">
        <thead><tr>{headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function StatsPage() {
  const { t, language } = useI18n();
  const state = useApi<Stats>("/api/admin/stats");
  const n = (value: string | number | null) => formatNumber(value ?? 0, language);
  return (
    <Page title={t("admin.stats")}>
      <p className="muted">{t("admin.statsDescription")}</p>
      <DataView state={state}>
        {(data) => (
          <div className="stack">
            <Card title={t("admin.farmersByDistrict")}>
              <Table headers={[t("admin.district"), t("admin.count")]} rows={data.farmersByDistrict.map((row) => [row.district ?? "—", n(row.count)])} />
            </Card>
            <Card title={t("admin.availableByCrop")}>
              <Table headers={[t("admin.crop"), t("admin.listings"), t("admin.kg")]} rows={data.availableByCrop.map((row) => [row.crop, n(row.listings), n(row.available_kg)])} />
            </Card>
            <Card title={t("admin.deliveredByCrop")}>
              <Table
                headers={[t("admin.crop"), t("admin.orders"), t("admin.kg"), t("admin.value")]}
                rows={data.deliveredLast90DaysByCrop.map((row) => [row.crop, n(row.orders), n(row.delivered_kg), formatRwf(row.value_rwf, language)])}
              />
            </Card>
            <Card title={t("admin.counterfeitReports")}>
              <Table
                headers={[t("admin.district"), t("field.status"), t("admin.count")]}
                rows={data.counterfeitReportsLast90Days.map((row) => [row.district ?? "—", t(`verify.status.${row.status}`), n(row.count)])}
              />
            </Card>
            <Card title={t("admin.productChecks")}>
              <Table
                headers={[t("field.status"), t("admin.count")]}
                rows={Object.entries(data.productChecksLast90Days).map(([result, count]) => [t(`verify.result.${result}`), n(count)])}
              />
            </Card>
          </div>
        )}
      </DataView>
    </Page>
  );
}
