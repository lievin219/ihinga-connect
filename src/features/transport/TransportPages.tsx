import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Card, DataView, Empty, ErrorState, Field, KeyValue, Loading, Page, StatusBadge, Tabs } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { Photo, PhotoInput } from "../../components/PhotoInput";
import { useI18n } from "../../i18n";
import { formatDate, formatNumber, formatRwf, todayIso } from "../../lib/format";
import type { GroupOrder } from "../orders/types";
import type { DriverProfile, TransportJob } from "./types";
import "./messages";

function JobCard({ job }: { job: TransportJob }) {
  const { t, language } = useI18n();
  return (
    <Card to={`/transport/jobs/${job.id}`} title={<>{job.cropName} <StatusBadge status={job.status} labelPrefix="transport.status" /></>}>
      <p className="small">{t("transport.route", { from: job.pickup.district, to: `${job.dropoff.name}, ${job.dropoff.district}` })}</p>
      <p className="small">
        {formatDate(job.scheduledDate, language)} · {t("transport.load", { kg: formatNumber(job.weightKg, language), km: formatNumber(job.distanceKm, language) })}
      </p>
      <p className="price">{t("transport.pay", { amount: formatRwf(job.driverFeeRwf, language) })}</p>
      {job.requiresCovered && <p className="small muted">{t("transport.needsCover")}</p>}
    </Card>
  );
}

function JobList({ path, query, empty }: { path: string; query?: Record<string, string>; empty?: string }) {
  const { t } = useI18n();
  const state = useApi<{ items: TransportJob[] }>(path, { ...query, limit: 50 });
  if (state.error instanceof ApiError && state.error.status === 403) {
    return (
      <Alert kind="warning">
        {state.error.message} <Link to="/transport/profile">{t("transport.profileTitle")}</Link>
      </Alert>
    );
  }
  return (
    <DataView state={state}>
      {(data) => data.items.length === 0 ? <Empty>{empty ?? t("transport.noJobs")}</Empty> : (
        <div className="stack">{data.items.map((job) => <JobCard key={job.id} job={job} />)}</div>
      )}
    </DataView>
  );
}

export function JobsPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"available" | "shared" | "mine">("available");
  const [filters, setFilters] = useState({ district: "", hubDistrict: "", date: "" });

  return (
    <Page title={t("transport.jobsTitle")} actions={<Link to="/transport/profile" className="button button-secondary">{t("transport.profileTitle")}</Link>}>
      <Tabs value={tab} onChange={setTab} options={[
        { value: "available", label: t("transport.available") },
        { value: "shared", label: t("transport.shared") },
        { value: "mine", label: t("transport.mine") },
      ]} />
      {tab === "available" && (
        <>
          <div className="filters">
            <Field label={t("transport.pickupDistrict")}>
              {(id) => <DistrictSelect id={id} value={filters.district} onChange={(district) => setFilters({ ...filters, district })} allowAny />}
            </Field>
            <Field label={t("transport.hubDistrict")}>
              {(id) => <DistrictSelect id={id} value={filters.hubDistrict} onChange={(hubDistrict) => setFilters({ ...filters, hubDistrict })} allowAny />}
            </Field>
            <Field label={t("transport.date")}>
              {(id) => <input id={id} type="date" min={todayIso()} value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} />}
            </Field>
          </div>
          <JobList path="/api/transport/jobs" query={filters} />
        </>
      )}
      {tab === "shared" && (
        <>
          <p className="muted small">{t("transport.sharedHelp")}</p>
          <JobList path="/api/transport/jobs/suggestions" />
        </>
      )}
      {tab === "mine" && <JobList path="/api/transport/jobs/mine" />}
    </Page>
  );
}

function CodeForm({ job, step, onDone }: { job: TransportJob; step: "pickup" | "deliver"; onDone: (job: TransportJob) => void }) {
  const { t } = useI18n();
  const [code, setCode] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api<{ job: TransportJob }>(`/api/transport/jobs/${job.id}/${step}`, {
      method: "POST", body: { code: code.trim(), photoUrl: photoUrl ?? undefined },
    }));
    if (result) onDone(result.job);
  }

  const pickup = step === "pickup";
  return (
    <Card title={pickup ? t("transport.confirmPickup") : t("transport.confirmDelivery")}>
      <p className="muted small">{pickup ? t("transport.pickupHelp") : t("transport.deliveryHelp")}</p>
      <form className="form" onSubmit={submit}>
        <Field label={pickup ? t("transport.pickupCodeLabel") : t("transport.deliveryCodeLabel")}>
          {(id) => <input id={id} inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required />}
        </Field>
        <PhotoInput value={photoUrl} onChange={setPhotoUrl} label={t("transport.photo")} onBusyChange={setUploading} />
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <Button type="submit" pending={action.pending} disabled={uploading}>{pickup ? t("transport.confirmPickup") : t("transport.confirmDelivery")}</Button>
      </form>
    </Card>
  );
}

export function JobDetailPage() {
  const { jobId } = useParams();
  const { t, language } = useI18n();
  const { user } = useAuth();
  const state = useApi<{ job: TransportJob }>(`/api/transport/jobs/${jobId}`);
  const action = useAction();
  const [message, setMessage] = useState<string | null>(null);

  async function accept() {
    const result = await action.run(() => api<{ job: TransportJob }>(`/api/transport/jobs/${jobId}/accept`, { method: "POST" }), { success: t("feedback.done") });
    if (result) state.setData(result);
  }

  async function release() {
    if (!window.confirm(t("transport.releaseConfirm"))) return;
    const done = await action.run(() => api(`/api/transport/jobs/${jobId}/release`, { method: "POST" }).then(() => true), { success: t("feedback.done") });
    if (done) state.reload();
  }

  return (
    <Page title={t("transport.jobTitle")} back="/transport/jobs">
      <DataView state={state}>
        {({ job }) => {
          const mine = job.driver?.id === user!.id;
          return (
            <div className="stack">
              {message && <Alert kind="success">{message}</Alert>}
              <Card title={<>{job.cropName} <StatusBadge status={job.status} labelPrefix="transport.status" /></>}>
                <KeyValue items={[
                  [t("transport.date"), formatDate(job.scheduledDate, language)],
                  [t("transport.pickup"), [job.pickup.sector, job.pickup.district].filter(Boolean).join(", ")],
                  [t("transport.dropoff"), [job.dropoff.name, job.dropoff.address, job.dropoff.district].filter(Boolean).join(", ")],
                  [t("market.field.quantity"), t("transport.load", { kg: formatNumber(job.weightKg, language), km: formatNumber(job.distanceKm, language) })],
                  [t("transport.earnings"), formatRwf(job.driverFeeRwf, language)],
                  job.farmer ? [t("transport.farmer"), <a key="f" href={`tel:${job.farmer.phone}`}>{job.farmer.fullName} · {job.farmer.phone}</a>] : null,
                ]} />
                {job.requiresCovered && <p className="small">{t("transport.needsCover")}</p>}
                {job.pickupPhotoUrl && <><p className="small">{t("transport.pickupPhoto")}</p><Photo url={job.pickupPhotoUrl} /></>}
                {job.deliveryPhotoUrl && <><p className="small">{t("transport.deliveryPhoto")}</p><Photo url={job.deliveryPhotoUrl} /></>}
              </Card>
              {action.error && <Alert kind="error">{action.error}</Alert>}
              {user!.role === "driver" && job.status === "open" && (
                <Button onClick={accept} pending={action.pending}>{t("transport.accept")}</Button>
              )}
              {mine && job.status === "assigned" && (
                <>
                  <CodeForm job={job} step="pickup" onDone={(updated) => { state.setData({ job: updated }); setMessage(t("transport.pickedUp")); }} />
                  <Button variant="ghost" onClick={release} disabled={action.pending}>{t("transport.release")}</Button>
                </>
              )}
              {mine && job.status === "picked_up" && (
                <CodeForm job={job} step="deliver" onDone={(updated) => { state.setData({ job: updated }); setMessage(t("transport.delivered")); }} />
              )}
            </div>
          );
        }}
      </DataView>
    </Page>
  );
}

const emptyProfile = {
  nationalId: "", licenseNumber: "", licenseExpiresOn: "", vehiclePlate: "", vehicleType: "pickup",
  capacityKg: "", insurancePolicyNumber: "", insuranceExpiresOn: "", transportPermitNumber: "",
  homeDistrict: "", isCovered: false, isRefrigerated: false,
};

type ProfileForm = typeof emptyProfile;

function fromProfile(profile: DriverProfile | undefined, district: string): ProfileForm {
  if (!profile) return { ...emptyProfile, homeDistrict: district };
  return {
    nationalId: profile.nationalId ?? "",
    licenseNumber: profile.licenseNumber ?? "",
    licenseExpiresOn: profile.licenseExpiresOn,
    vehiclePlate: profile.vehiclePlate,
    vehicleType: profile.vehicleType,
    capacityKg: String(Number(profile.capacityKg)),
    insurancePolicyNumber: profile.insurancePolicyNumber ?? "",
    insuranceExpiresOn: profile.insuranceExpiresOn,
    transportPermitNumber: profile.transportPermitNumber ?? "",
    homeDistrict: profile.homeDistrict ?? district,
    isCovered: profile.isCovered,
    isRefrigerated: profile.isRefrigerated,
  };
}

function DriverProfileForm({ profile, onSaved }: { profile?: DriverProfile; onSaved: (profile: DriverProfile) => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const [form, setForm] = useState<ProfileForm>(() => fromProfile(profile, user!.district));
  const action = useAction();
  const text = (field: keyof ProfileForm, type = "text", extra: Record<string, unknown> = {}) => (id: string) => (
    <input id={id} type={type} value={form[field] as string} onChange={(e) => setForm({ ...form, [field]: e.target.value })} required {...extra} />
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api<{ profile: DriverProfile }>("/api/transport/drivers/me", {
      method: "PUT",
      body: { ...form, transportPermitNumber: form.transportPermitNumber.trim() || undefined },
    }));
    if (result) onSaved(result.profile);
  }

  return (
    <form className="form" onSubmit={submit}>
      <Field label={t("transport.field.nationalId")}>{text("nationalId", "text", { inputMode: "numeric", maxLength: 32 })}</Field>
      <div className="filters">
        <Field label={t("transport.field.licenseNumber")}>{text("licenseNumber", "text", { maxLength: 32 })}</Field>
        <Field label={t("transport.field.licenseExpiresOn")}>{text("licenseExpiresOn", "date", { min: todayIso() })}</Field>
      </div>
      <div className="filters">
        <Field label={t("transport.field.vehiclePlate")}>{text("vehiclePlate", "text", { maxLength: 16 })}</Field>
        <Field label={t("transport.field.vehicleType")}>
          {(id) => (
            <select id={id} value={form.vehicleType} onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}>
              {["motorcycle", "pickup", "van", "truck"].map((type) => <option key={type} value={type}>{t(`transport.vehicle.${type}`)}</option>)}
            </select>
          )}
        </Field>
        <Field label={t("transport.field.capacityKg")}>{text("capacityKg", "number", { min: 1, step: 0.1, inputMode: "decimal" })}</Field>
      </div>
      <div className="filters">
        <Field label={t("transport.field.insurancePolicyNumber")}>{text("insurancePolicyNumber", "text", { maxLength: 64 })}</Field>
        <Field label={t("transport.field.insuranceExpiresOn")}>{text("insuranceExpiresOn", "date", { min: todayIso() })}</Field>
      </div>
      <Field label={t("transport.field.transportPermitNumber")}>
        {(id) => <input id={id} value={form.transportPermitNumber} onChange={(e) => setForm({ ...form, transportPermitNumber: e.target.value })} maxLength={64} />}
      </Field>
      <Field label={t("transport.field.homeDistrict")}>
        {(id) => <DistrictSelect id={id} value={form.homeDistrict} onChange={(homeDistrict) => setForm({ ...form, homeDistrict })} required />}
      </Field>
      <label className="checkbox">
        <input type="checkbox" checked={form.isCovered} onChange={(e) => setForm({ ...form, isCovered: e.target.checked })} />
        <span>{t("transport.field.isCovered")}</span>
      </label>
      <label className="checkbox">
        <input type="checkbox" checked={form.isRefrigerated} onChange={(e) => setForm({ ...form, isRefrigerated: e.target.checked })} />
        <span>{t("transport.field.isRefrigerated")}</span>
      </label>
      {profile && <p className="muted small">{t("transport.profileSaveNote")}</p>}
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
    </form>
  );
}

export function DriverProfilePage() {
  const { t } = useI18n();
  const state = useApi<{ profile: DriverProfile }>("/api/transport/drivers/me");
  const [saved, setSaved] = useState(false);
  const missing = state.error instanceof ApiError && state.error.status === 404;
  const profile = state.data?.profile;

  if (state.loading && !state.data) return <Loading />;
  if (state.error && !missing) return <ErrorState error={state.error} onRetry={state.reload} />;

  return (
    <Page title={t("transport.profileTitle")}>
      {saved && <Alert kind="success">{t("transport.profileSaved")}</Alert>}
      {profile && (
        <Card>
          <p>{t("transport.verification")}: <StatusBadge status={profile.verificationStatus} /></p>
          {profile.verificationStatus === "pending" && <p className="muted small">{t("transport.profilePending")}</p>}
          {["rejected", "suspended"].includes(profile.verificationStatus) && (
            <Alert kind="warning">{t("transport.profileRejected", { note: profile.verificationNote ?? "" })}</Alert>
          )}
        </Card>
      )}
      <DriverProfileForm
        key={profile?.reviewedAt ?? "new"}
        profile={profile}
        onSaved={(next) => { state.setData({ profile: next }); setSaved(true); }}
      />
    </Page>
  );
}

/** On an order page: transport status, the farmer's pickup code, or the driver's contact for buyers. */
export function OrderTransportSection({ order }: { order: GroupOrder }) {
  const { t } = useI18n();
  const hasJob = ["ready_for_pickup", "in_transit", "delivered"].includes(order.status);
  const state = useApi<{ job: TransportJob }>(hasJob ? `/api/transport/orders/${order.id}` : null);
  if (!hasJob || !state.data) return null;
  const { job } = state.data;
  return (
    <Card title={<>{t("transport.orderSection")} <StatusBadge status={job.status} labelPrefix="transport.status" /></>}>
      {job.status === "open" && <p className="small">{t("transport.waitingDriver")}</p>}
      {job.pickupCode && (
        <>
          <p className="small"><strong>{t("transport.yourPickupCode")}</strong></p>
          <div className="code-box">{job.pickupCode}</div>
          <p className="small muted">{t("transport.pickupCodeHelp")}</p>
        </>
      )}
      {job.driver && (
        <KeyValue items={[
          [t("transport.driver"), job.driver.fullName],
          [t("field.phone"), <a key="p" href={`tel:${job.driver.phone}`}>{job.driver.phone}</a>],
          [t("transport.vehicle"), `${t(`transport.vehicle.${job.driver.vehicleType}`)} · ${job.driver.vehiclePlate}`],
        ]} />
      )}
    </Card>
  );
}
