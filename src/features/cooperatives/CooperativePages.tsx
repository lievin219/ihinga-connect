import { useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Card, DataView, Empty, Field, KeyValue, Page, Tabs } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatNumber, formatRwf, todayIso } from "../../lib/format";
import { ListingSummary } from "../market/ListingPages";
import type { Listing } from "../market/types";
import { GroupMessages } from "../messages/GroupMessages";
import "./messages";

interface Cooperative {
  id: string;
  name: string;
  district: string;
  registrationNumber: string | null;
  description: string | null;
  isVerified: boolean;
  memberCount: number;
  createdAt: string;
  myRole?: "manager" | "member";
  myStatus?: "pending" | "active";
}

interface Member {
  userId: string;
  fullName: string;
  district: string;
  role: "manager" | "member";
  status: "pending" | "active";
  joinedAt: string | null;
  phone?: string;
}

type SharedListing = Listing & { contributions: Array<{ farmerId: string; fullName: string; quantity: string }> };

function CooperativeCard({ cooperative }: { cooperative: Cooperative }) {
  const { t } = useI18n();
  return (
    <Card to={`/cooperatives/${cooperative.id}`} title={<>{cooperative.name} {cooperative.isVerified && <span className="badge badge-approved">✓ {t("coop.verified")}</span>}</>}>
      <p className="small">{cooperative.district} · {t("coop.members", { count: cooperative.memberCount })}</p>
      {cooperative.myStatus && (
        <p className="muted small">{cooperative.myStatus === "pending" ? t("coop.status.pending") : t(`coop.role.${cooperative.myRole}`)}</p>
      )}
    </Card>
  );
}

function CreateCooperative() {
  const { t } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", district: user!.district, registrationNumber: "", description: "" });
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api<{ cooperative: Cooperative }>("/api/cooperatives", {
      method: "POST",
      body: {
        name: form.name.trim(),
        district: form.district,
        registrationNumber: form.registrationNumber.trim() || undefined,
        description: form.description.trim() || undefined,
      },
    }), { success: t("feedback.saved") });
    if (result) navigate(`/cooperatives/${result.cooperative.id}`);
  }

  return (
    <Card title={t("coop.create")}>
      <form className="form" onSubmit={submit}>
        <Field label={t("coop.name")}>
          {(id) => <input id={id} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} maxLength={160} />}
        </Field>
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={form.district} onChange={(district) => setForm({ ...form, district })} required />}
        </Field>
        <Field label={t("coop.registrationNumber")}>
          {(id) => <input id={id} value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })} maxLength={64} />}
        </Field>
        <Field label={t("coop.description_")}>
          {(id) => <textarea id={id} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={1000} />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <Button type="submit" pending={action.pending}>{t("coop.create")}</Button>
      </form>
    </Card>
  );
}

export function CooperativesPage() {
  const { t } = useI18n();
  const { hasRole } = useAuth();
  const [tab, setTab] = useState<"mine" | "find">("mine");
  const [filters, setFilters] = useState({ search: "", district: "" });
  const mine = useApi<{ items: Cooperative[] }>(tab === "mine" ? "/api/cooperatives/mine" : null);
  const all = useApi<{ items: Cooperative[] }>(tab === "find" ? "/api/cooperatives" : null, { ...filters, limit: 50 });

  return (
    <Page title={t("coop.title")}>
      <Tabs value={tab} onChange={setTab} options={[
        { value: "mine", label: t("coop.mine") },
        { value: "find", label: t("coop.find") },
      ]} />
      {tab === "mine" ? (
        <>
          <DataView state={mine}>
            {(data) => data.items.length === 0 ? <Empty>{t("coop.none")}</Empty> : (
              <div className="stack">{data.items.map((c) => <CooperativeCard key={c.id} cooperative={c} />)}</div>
            )}
          </DataView>
          {hasRole("farmer") && <CreateCooperative />}
        </>
      ) : (
        <>
          <div className="filters">
            <Field label={t("action.search")}>
              {(id) => <input id={id} type="search" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />}
            </Field>
            <Field label={t("field.district")}>
              {(id) => <DistrictSelect id={id} value={filters.district} onChange={(district) => setFilters({ ...filters, district })} allowAny />}
            </Field>
          </div>
          <DataView state={all}>
            {(data) => data.items.length === 0 ? <Empty>{t("coop.noneFound")}</Empty> : (
              <div className="stack">{data.items.map((c) => <CooperativeCard key={c.id} cooperative={c} />)}</div>
            )}
          </DataView>
        </>
      )}
    </Page>
  );
}

function Members({ cooperativeId, isManager }: { cooperativeId: string; isManager: boolean }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const state = useApi<{ items: Member[] }>(`/api/cooperatives/${cooperativeId}/members`);
  const action = useAction();

  async function act(member: Member, body: { action: string; role?: string }) {
    const done = await action.run(() => api(`/api/cooperatives/${cooperativeId}/members/${member.userId}`, { method: "POST", body }).then(() => true), { success: t("feedback.saved") });
    if (done) state.reload();
  }

  return (
    <Card title={t("coop.membersTitle")}>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <DataView state={state}>
        {(data) => (
          <div className="stack">
            {data.items.map((member) => (
              <div key={member.userId} className="row-between">
                <span>
                  <strong>{member.fullName}</strong>{" "}
                  <span className="muted small">
                    {member.status === "pending" ? t("coop.status.pending") : t(`coop.role.${member.role}`)} · {member.district}
                    {member.phone && <> · <a href={`tel:${member.phone}`}>{member.phone}</a></>}
                  </span>
                </span>
                {isManager && member.userId !== user!.id && (
                  <span className="row">
                    {member.status === "pending" && <Button variant="secondary" onClick={() => act(member, { action: "approve" })} disabled={action.pending}>{t("coop.approve")}</Button>}
                    {member.status === "active" && (
                      <Button variant="ghost" disabled={action.pending} onClick={() => act(member, { action: "set_role", role: member.role === "manager" ? "member" : "manager" })}>
                        {member.role === "manager" ? t("coop.makeMember") : t("coop.makeManager")}
                      </Button>
                    )}
                    <Button variant="ghost" onClick={() => act(member, { action: "remove" })} disabled={action.pending}>{t("coop.remove")}</Button>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </DataView>
    </Card>
  );
}

function NewSharedListing({ cooperativeId, district, onCreated }: { cooperativeId: string; district: string; onCreated: () => void }) {
  const { t, language } = useI18n();
  const members = useApi<{ items: Member[] }>(`/api/cooperatives/${cooperativeId}/members`);
  const [form, setForm] = useState({
    cropName: "", unit: "kg", unitWeightKg: "", pricePerUnitRwf: "", qualityGrade: "", availableFrom: todayIso(), description: "", isPerishable: false,
  });
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [created, setCreated] = useState(false);
  const action = useAction();
  const isKg = ["kg", "kgs", "kilogram", "kilograms"].includes(form.unit.trim().toLowerCase());
  const contributions = Object.entries(quantities).filter(([, quantity]) => Number(quantity) > 0).map(([farmerId, quantity]) => ({ farmerId, quantity }));
  const total = contributions.reduce((sum, c) => sum + Number(c.quantity), 0);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setCreated(false);
    setProblem(contributions.length ? null : t("coop.needContribution"));
    if (!contributions.length) return;
    const result = await action.run(() => api(`/api/cooperatives/${cooperativeId}/listings`, {
      method: "POST",
      body: {
        cropName: form.cropName.trim(),
        unit: form.unit.trim(),
        unitWeightKg: isKg ? undefined : form.unitWeightKg,
        pricePerUnitRwf: form.pricePerUnitRwf,
        qualityGrade: form.qualityGrade || undefined,
        availableFrom: form.availableFrom,
        district,
        description: form.description.trim() || undefined,
        isPerishable: form.isPerishable,
        contributions,
      },
    }));
    if (result) {
      setQuantities({});
      setCreated(true);
      onCreated();
    }
  }

  return (
    <Card title={t("coop.newListing")}>
      <p className="muted small">{t("coop.listingsHelp")}</p>
      <form className="form" onSubmit={submit}>
        <div className="filters">
          <Field label={t("market.field.crop")}>
            {(id) => <input id={id} value={form.cropName} onChange={(e) => setForm({ ...form, cropName: e.target.value })} required maxLength={100} />}
          </Field>
          <Field label={t("market.field.unit")}>
            {(id) => <input id={id} value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} required maxLength={32} />}
          </Field>
          {!isKg && (
            <Field label={t("market.field.unitWeight")}>
              {(id) => <input id={id} type="number" min="0.001" step="0.001" value={form.unitWeightKg} onChange={(e) => setForm({ ...form, unitWeightKg: e.target.value })} required />}
            </Field>
          )}
          <Field label={t("market.field.price")}>
            {(id) => <input id={id} type="number" min="1" inputMode="numeric" value={form.pricePerUnitRwf} onChange={(e) => setForm({ ...form, pricePerUnitRwf: e.target.value })} required />}
          </Field>
          <Field label={t("market.grade")}>
            {(id) => (
              <select id={id} value={form.qualityGrade} onChange={(e) => setForm({ ...form, qualityGrade: e.target.value })}>
                <option value="">–</option>
                {["A", "B", "C"].map((grade) => <option key={grade} value={grade}>{t("market.gradeLabel", { grade })}</option>)}
              </select>
            )}
          </Field>
          <Field label={t("market.field.availableFrom")}>
            {(id) => <input id={id} type="date" value={form.availableFrom} onChange={(e) => setForm({ ...form, availableFrom: e.target.value })} required />}
          </Field>
        </div>
        <Field label={t("market.field.description")}>
          {(id) => <textarea id={id} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={1000} />}
        </Field>
        <label className="checkbox">
          <input type="checkbox" checked={form.isPerishable} onChange={(e) => setForm({ ...form, isPerishable: e.target.checked })} />
          <span>{t("market.field.perishable")}</span>
        </label>
        <h3>{t("coop.contributions")}</h3>
        {members.data?.items.filter((m) => m.status === "active").map((member) => (
          <Field key={member.userId} label={t("coop.contributionFor", { name: member.fullName })}>
            {(id) => (
              <input id={id} type="number" min="0" step="0.001" inputMode="decimal" value={quantities[member.userId] ?? ""}
                onChange={(e) => setQuantities({ ...quantities, [member.userId]: e.target.value })} />
            )}
          </Field>
        ))}
        <p className="price">{t("coop.total", { quantity: formatNumber(total, language), unit: form.unit })}</p>
        {problem && <Alert kind="warning">{problem}</Alert>}
        {action.error && <Alert kind="error">{action.error}</Alert>}
        {created && <Alert kind="success">{t("coop.listingCreated")}</Alert>}
        <Button type="submit" pending={action.pending}>{t("coop.newListing")}</Button>
      </form>
    </Card>
  );
}

function SharedListings({ cooperativeId, district, isManager }: { cooperativeId: string; district: string; isManager: boolean }) {
  const { t, language } = useI18n();
  const state = useApi<{ items: SharedListing[] }>(`/api/cooperatives/${cooperativeId}/listings`);
  return (
    <div className="stack">
      <h2>{t("coop.listingsTitle")}</h2>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty /> : data.items.map((listing) => (
          <Card key={listing.id} to={`/market/listings/${listing.id}`} title={listing.cropName}>
            <ListingSummary listing={listing} />
            <p className="small">
              {listing.contributions.map((c) => `${c.fullName}: ${formatNumber(c.quantity, language)} ${listing.unit}`).join(" · ")}
            </p>
          </Card>
        ))}
      </DataView>
      {isManager && <NewSharedListing cooperativeId={cooperativeId} district={district} onCreated={state.reload} />}
    </div>
  );
}

interface Dashboard {
  members: Record<string, number>;
  listings: { available: number; total: number };
  orders: Record<string, number>;
  salesDeliveredRwf: string;
  memberEarnings: Array<{ userId: string; fullName: string; totalRwf: string }>;
}

function CooperativeDashboard({ cooperativeId }: { cooperativeId: string }) {
  const { t, language } = useI18n();
  const state = useApi<Dashboard>(`/api/cooperatives/${cooperativeId}/dashboard`);
  return (
    <DataView state={state}>
      {(data) => (
        <div className="stack">
          <div className="stat-grid">
            <div className="stat"><strong>{formatRwf(data.salesDeliveredRwf, language)}</strong><span>{t("coop.salesDelivered")}</span></div>
            <div className="stat"><strong>{data.members.active ?? 0}</strong><span>{t("coop.activeMembers")}</span></div>
            <div className="stat"><strong>{data.members.pending ?? 0}</strong><span>{t("coop.pendingRequests")}</span></div>
            <div className="stat"><strong>{data.listings.available}</strong><span>{t("coop.availableListings")}</span></div>
          </div>
          {Object.keys(data.orders).length > 0 && (
            <Card title={t("orders.title")}>
              <KeyValue items={Object.entries(data.orders).map(([status, count]) => [t(`orders.status.${status}`), count])} />
            </Card>
          )}
          <Card title={t("coop.earnings")}>
            {data.memberEarnings.length === 0 ? <Empty /> : (
              <KeyValue items={data.memberEarnings.map((row) => [row.fullName, formatRwf(row.totalRwf, language)])} />
            )}
          </Card>
        </div>
      )}
    </DataView>
  );
}

export function CooperativePage() {
  const { cooperativeId } = useParams();
  const { t } = useI18n();
  const { user, hasRole } = useAuth();
  const navigate = useNavigate();
  const state = useApi<{ cooperative: Cooperative; myMembership: { role: "manager" | "member"; status: "pending" | "active" } | null }>(`/api/cooperatives/${cooperativeId}`);
  const [tab, setTab] = useState<"overview" | "sales" | "messages" | "dashboard">("overview");
  const action = useAction();
  const [joined, setJoined] = useState(false);

  async function join() {
    const result = await action.run(() => api(`/api/cooperatives/${cooperativeId}/join`, { method: "POST" }));
    if (result) {
      setJoined(true);
      state.reload();
    }
  }

  async function leave() {
    if (!window.confirm(t("coop.leaveConfirm"))) return;
    const done = await action.run(() => api(`/api/cooperatives/${cooperativeId}/leave`, { method: "POST" }).then(() => true), { success: t("feedback.left") });
    if (done) navigate("/cooperatives");
  }

  async function verify(isVerified: boolean) {
    const result = await action.run(() => api(`/api/cooperatives/${cooperativeId}/verify`, { method: "POST", body: { isVerified } }), { success: t("feedback.saved") });
    if (result) state.reload();
  }

  return (
    <Page title={state.data?.cooperative.name ?? t("coop.title")} back="/cooperatives">
      <DataView state={state}>
        {({ cooperative, myMembership }) => {
          const active = myMembership?.status === "active";
          const isManager = (active && myMembership?.role === "manager") || user!.role === "admin";
          const tabs: Array<{ value: typeof tab; label: string }> = [{ value: "overview", label: t("coop.membersTitle") }];
          if (active || user!.role === "admin") tabs.push({ value: "sales", label: t("coop.listingsTitle") }, { value: "messages", label: t("messages.title") });
          if (isManager) tabs.push({ value: "dashboard", label: t("coop.dashboard") });
          return (
            <div className="stack">
              <Card>
                <p>
                  {cooperative.district} · {t("coop.members", { count: cooperative.memberCount })}
                  {cooperative.isVerified && <> · <span className="badge badge-approved">✓ {t("coop.verified")}</span></>}
                </p>
                {cooperative.registrationNumber && <p className="small muted">{cooperative.registrationNumber}</p>}
                {cooperative.description && <p>{cooperative.description}</p>}
                {myMembership && <p className="small"><strong>{myMembership.status === "pending" ? t("coop.status.pending") : t(`coop.role.${myMembership.role}`)}</strong></p>}
                {action.error && <Alert kind="error">{action.error}</Alert>}
                {joined && <Alert kind="success">{t("coop.joinSent")}</Alert>}
                <div className="row">
                  {!myMembership && hasRole("farmer") && <Button onClick={join} pending={action.pending}>{t("coop.join")}</Button>}
                  {myMembership && <Button variant="ghost" onClick={leave} disabled={action.pending}>{t("coop.leave")}</Button>}
                  {hasRole("admin") && (
                    <Button variant="secondary" onClick={() => verify(!cooperative.isVerified)} disabled={action.pending}>
                      {cooperative.isVerified ? t("coop.unverify") : t("coop.verify")}
                    </Button>
                  )}
                </div>
              </Card>
              {tabs.length > 1 && <Tabs value={tab} onChange={setTab} options={tabs} />}
              {tab === "overview" && (active || user!.role === "admin") && <Members cooperativeId={cooperative.id} isManager={isManager} />}
              {tab === "sales" && <SharedListings cooperativeId={cooperative.id} district={cooperative.district} isManager={isManager && user!.role === "farmer"} />}
              {tab === "messages" && <GroupMessages context="cooperative" id={cooperative.id} />}
              {tab === "dashboard" && <CooperativeDashboard cooperativeId={cooperative.id} />}
            </div>
          );
        }}
      </DataView>
    </Page>
  );
}
