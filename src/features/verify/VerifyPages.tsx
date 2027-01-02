import { useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Card, DataView, Empty, Field, KeyValue, Page, StatusBadge, Tabs } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { Photo, PhotoInput } from "../../components/PhotoInput";
import { useI18n } from "../../i18n";
import { formatDate, formatDateTime } from "../../lib/format";
import { ProductSelect } from "../inputs/BrowseInputs";
import "./messages";

type CheckResult = "genuine" | "recalled" | "expired" | "unknown";

interface CodeCheck {
  code: string | null;
  result: CheckResult;
  product?: { id: string; name: string; category: string; manufacturer: string | null; registrationNumber: string | null };
  batchNumber?: string;
  expiresOn?: string | null;
}

interface SellerCheck {
  officialRegistry: Array<{ licenseNumber: string; businessName: string; district: string | null; validUntil: string | null; isCurrent: boolean }>;
  ihingaSellers: Array<{ userId: string; businessName: string; licenseNumber: string; district: string; verificationStatus: string; onOfficialRegistry: boolean }>;
}

export interface CounterfeitReport {
  id: string;
  reporter: { id: string; fullName: string };
  sellerUserId: string | null;
  sellerName: string | null;
  productCode: string | null;
  productName: string | null;
  description: string;
  district: string;
  photoUrl: string | null;
  status: "new" | "investigating" | "confirmed" | "dismissed";
  resolutionNote: string | null;
  createdAt: string;
}

const RESULT_KIND: Record<CheckResult, "success" | "error" | "warning"> = {
  genuine: "success", recalled: "error", expired: "error", unknown: "warning",
};

interface BarcodeDetectorLike {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => BarcodeDetectorLike;
  }
}

/** Reads a QR or barcode from a photo, on browsers with the BarcodeDetector API (Chrome on Android). */
function ScanButton({ onCode }: { onCode: (code: string) => void }) {
  const { t } = useI18n();
  const [failed, setFailed] = useState(false);
  if (typeof window === "undefined" || !window.BarcodeDetector) return null;

  async function scan(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !window.BarcodeDetector) return;
    setFailed(false);
    try {
      const bitmap = await createImageBitmap(file);
      const [found] = await new window.BarcodeDetector().detect(bitmap);
      if (found?.rawValue) {
        // QR codes may hold a link ending in the code; keep the last path part.
        onCode(found.rawValue.trim().split("/").pop() ?? found.rawValue);
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    }
    event.target.value = "";
  }

  return (
    <div>
      <label className="button button-secondary">
        📷 {t("verify.scan")}
        <input type="file" accept="image/*" capture="environment" onChange={scan} className="sr-only" />
      </label>
      {failed && <p className="field-error small">{t("verify.scanFailed")}</p>}
    </div>
  );
}

function ProductCheck() {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [check, setCheck] = useState<CodeCheck | null>(null);
  const action = useAction();

  async function run(value: string) {
    const trimmed = value.trim();
    if (!trimmed) return;
    setCheck(null);
    const result = await action.run(() => api<CodeCheck>(`/api/verify/products/${encodeURIComponent(trimmed)}`));
    if (result) setCheck(result);
  }

  return (
    <div className="stack">
      <form className="form" onSubmit={(event: FormEvent) => { event.preventDefault(); run(code); }}>
        <Field label={t("verify.code")} hint={t("verify.codeHint")}>
          {(id) => (
            <input id={id} value={code} autoCapitalize="characters" autoComplete="off" onChange={(e) => setCode(e.target.value.toUpperCase())} required maxLength={60} />
          )}
        </Field>
        <div className="row">
          <Button type="submit" pending={action.pending}>{t("verify.check")}</Button>
          <ScanButton onCode={(scanned) => { setCode(scanned.toUpperCase()); run(scanned); }} />
        </div>
      </form>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      {check && (
        <Alert kind={RESULT_KIND[check.result]}>
          <strong>{t(`verify.result.${check.result}`)}</strong>
          <p>{t(`verify.advice.${check.result}`)}</p>
          {check.product && (
            <KeyValue items={[
              [t("inputs.product"), check.product.name],
              check.product.manufacturer ? [t("verify.manufacturer"), check.product.manufacturer] : null,
              check.product.registrationNumber ? [t("verify.registration"), check.product.registrationNumber] : null,
              check.batchNumber ? [t("verify.batch"), check.batchNumber] : null,
              check.expiresOn ? [t("verify.expires"), formatDate(check.expiresOn, language)] : null,
            ]} />
          )}
          {check.result !== "genuine" && (
            <Button variant="secondary" onClick={() => navigate(`/verify/report?code=${encodeURIComponent(check.code ?? code)}`)}>
              {t("verify.reportThis")}
            </Button>
          )}
        </Alert>
      )}
    </div>
  );
}

function SellerLookup() {
  const { t, language } = useI18n();
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const state = useApi<SellerCheck>(submitted.length >= 3 ? "/api/verify/sellers" : null, { query: submitted });

  return (
    <div className="stack">
      <form className="form" onSubmit={(event) => { event.preventDefault(); setSubmitted(query.trim()); }}>
        <Field label={t("verify.sellerQuery")} hint={t("verify.sellerQueryHint")}>
          {(id) => <input id={id} type="search" value={query} onChange={(e) => setQuery(e.target.value)} minLength={3} required />}
        </Field>
        <Button type="submit">{t("verify.check")}</Button>
      </form>
      {submitted && (
        <DataView state={state}>
          {(data) => data.officialRegistry.length === 0 && data.ihingaSellers.length === 0 ? <Alert kind="warning">{t("verify.noMatch")}</Alert> : (
            <>
              <h2>{t("verify.official")}</h2>
              {data.officialRegistry.length === 0 ? <Empty /> : data.officialRegistry.map((entry) => (
                <Card key={entry.licenseNumber} title={entry.businessName}>
                  <p className="small">{t("inputs.licence", { number: entry.licenseNumber })}{entry.district && <> · {entry.district}</>}</p>
                  <p className="small">
                    <span className={`badge ${entry.isCurrent ? "badge-approved" : "badge-expired"}`}>{entry.isCurrent ? t("verify.current") : t("verify.notCurrent")}</span>
                    {entry.validUntil && <> {t("verify.validUntil", { date: formatDate(entry.validUntil, language) })}</>}
                  </p>
                </Card>
              ))}
              <h2>{t("verify.onIhinga")}</h2>
              {data.ihingaSellers.length === 0 ? <Empty /> : data.ihingaSellers.map((seller) => (
                <Card key={seller.userId} title={seller.businessName}>
                  <p className="small">{t("inputs.licence", { number: seller.licenseNumber })} · {seller.district}</p>
                  <p className="small">
                    <StatusBadge status={seller.verificationStatus} />{" "}
                    {seller.onOfficialRegistry ? t("verify.onRegistry") : t("verify.notOnRegistry")}
                  </p>
                  {seller.verificationStatus === "approved" && <Link to={`/inputs/sellers/${seller.userId}`} className="small">{t("inputs.sellerTitle")}</Link>}
                </Card>
              ))}
            </>
          )}
        </DataView>
      )}
    </div>
  );
}

export function VerifyPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [tab, setTab] = useState<"product" | "seller">("product");
  return (
    <Page title={t("verify.title")} actions={user && <Link to="/verify/report" className="button button-secondary">{t("verify.reportTitle")}</Link>}>
      <Tabs value={tab} onChange={setTab} options={[
        { value: "product", label: t("verify.product") },
        { value: "seller", label: t("verify.seller") },
      ]} />
      {tab === "product" ? <ProductCheck /> : <SellerLookup />}
    </Page>
  );
}

export function ReportFakePage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const [form, setForm] = useState({
    sellerName: "", productCode: params.get("code") ?? "", productName: "", description: "", district: user!.district,
  });
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const subject = [form.sellerName, form.productCode, form.productName].some((value) => value.trim());
    setProblem(subject ? null : t("verify.needSubject"));
    if (!subject) return;
    const result = await action.run(() => api("/api/verify/reports", {
      method: "POST",
      body: {
        sellerName: form.sellerName.trim() || undefined,
        productCode: form.productCode.trim() || undefined,
        productName: form.productName.trim() || undefined,
        description: form.description.trim(),
        district: form.district,
        photoUrl: photoUrl ?? undefined,
      },
    }));
    if (result) setDone(true);
  }

  if (done) {
    return (
      <Page title={t("verify.reportTitle")}>
        <Alert kind="success">{t("verify.reported")}</Alert>
        <Link to="/verify/reports/mine" className="button button-secondary">{t("verify.myReports")}</Link>
      </Page>
    );
  }

  return (
    <Page title={t("verify.reportTitle")} back="/verify">
      <p className="muted">{t("verify.reportHelp")}</p>
      <form className="form" onSubmit={submit}>
        <Field label={t("verify.sellerName")}>
          {(id) => <input id={id} value={form.sellerName} onChange={(e) => setForm({ ...form, sellerName: e.target.value })} maxLength={160} />}
        </Field>
        <Field label={t("verify.productCode")}>
          {(id) => <input id={id} value={form.productCode} onChange={(e) => setForm({ ...form, productCode: e.target.value.toUpperCase() })} maxLength={40} />}
        </Field>
        <Field label={t("verify.productName")}>
          {(id) => <input id={id} value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} maxLength={160} />}
        </Field>
        {problem && <Alert kind="warning">{problem}</Alert>}
        <Field label={t("verify.whatHappened")} hint={t("verify.whatHappenedHint")}>
          {(id) => <textarea id={id} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required minLength={10} maxLength={2000} />}
        </Field>
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={form.district} onChange={(district) => setForm({ ...form, district })} required />}
        </Field>
        <PhotoInput value={photoUrl} onChange={setPhotoUrl} label={t("verify.photoOptional")} onBusyChange={setUploading} />
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <Button type="submit" pending={action.pending} disabled={uploading}>{t("action.submit")}</Button>
      </form>
    </Page>
  );
}

function ReportCard({ report, children }: { report: CounterfeitReport; children?: ReactNode }) {
  const { t, language } = useI18n();
  const subject = [report.productName, report.productCode, report.sellerName].filter(Boolean).join(" · ");
  return (
    <Card title={<>{subject} <StatusBadge status={report.status} labelPrefix="verify.status" /></>}>
      <p>{report.description}</p>
      <p className="muted small">
        {report.district} · {formatDateTime(report.createdAt, language)} · {t("verify.reportedBy", { name: report.reporter.fullName })}
      </p>
      {report.photoUrl && <Photo url={report.photoUrl} alt={t("verify.photo")} />}
      {report.resolutionNote && <Alert kind="info">{report.resolutionNote}</Alert>}
      {children}
    </Card>
  );
}

export function MyReportsPage() {
  const { t } = useI18n();
  const state = useApi<{ items: CounterfeitReport[] }>("/api/verify/reports/mine");
  return (
    <Page title={t("verify.myReports")}>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("verify.noReports")}</Empty> : (
          <div className="stack">{data.items.map((report) => <ReportCard key={report.id} report={report} />)}</div>
        )}
      </DataView>
    </Page>
  );
}

function ReportActions({ report, onSaved }: { report: CounterfeitReport; onSaved: () => void }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<string>(report.status === "new" ? "investigating" : report.status);
  const [note, setNote] = useState("");
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api(`/api/verify/reports/${report.id}`, {
      method: "PATCH", body: { status, note: note.trim() || undefined },
    }), { success: t("feedback.saved") });
    if (result) {
      setNote("");
      onSaved();
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="filters">
        <Field label={t("field.status")}>
          {(id) => (
            <select id={id} value={status} onChange={(e) => setStatus(e.target.value)}>
              {["investigating", "confirmed", "dismissed"].map((s) => <option key={s} value={s}>{t(`verify.status.${s}`)}</option>)}
            </select>
          )}
        </Field>
        <Field label={t("verify.note")}>
          {(id) => <input id={id} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />}
        </Field>
      </div>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <Button type="submit" variant="secondary" pending={action.pending}>{t("verify.setStatus")}</Button>
    </form>
  );
}

export function ReportsQueuePage() {
  const { t } = useI18n();
  const [status, setStatus] = useState("new");
  const [district, setDistrict] = useState("");
  const state = useApi<{ items: CounterfeitReport[] }>("/api/verify/reports", { status, district, limit: 50 });
  return (
    <Page title={t("verify.reportsTitle")}>
      <div className="filters">
        <Field label={t("field.status")}>
          {(id) => (
            <select id={id} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">{t("verify.anyStatus")}</option>
              {["new", "investigating", "confirmed", "dismissed"].map((s) => <option key={s} value={s}>{t(`verify.status.${s}`)}</option>)}
            </select>
          )}
        </Field>
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={district} onChange={setDistrict} allowAny />}
        </Field>
      </div>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("verify.noReports")}</Empty> : (
          <div className="stack">
            {data.items.map((report) => (
              <ReportCard key={report.id} report={report}>
                {["new", "investigating"].includes(report.status) && <ReportActions report={report} onSaved={state.reload} />}
              </ReportCard>
            ))}
          </div>
        )}
      </DataView>
    </Page>
  );
}

function RegisterCodes() {
  const { t } = useI18n();
  const [form, setForm] = useState({ productId: "", batchNumber: "", expiresOn: "", codes: "" });
  const [message, setMessage] = useState<string | null>(null);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    const codes = form.codes.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const result = await action.run(() => api<{ registered: number; skippedExisting: number }>("/api/verify/codes", {
      method: "POST",
      body: { productId: form.productId, batchNumber: form.batchNumber.trim(), expiresOn: form.expiresOn || undefined, codes },
    }));
    if (result) {
      setMessage(t("verify.registered", { count: result.registered, skipped: result.skippedExisting }));
      setForm({ ...form, codes: "" });
    }
  }

  return (
    <Card title={t("verify.registerCodes")}>
      <form className="form" onSubmit={submit}>
        <Field label={t("inputs.product")}>
          {(id) => <ProductSelect id={id} value={form.productId} onChange={(productId) => setForm({ ...form, productId })} required />}
        </Field>
        <div className="filters">
          <Field label={t("verify.batch")}>
            {(id) => <input id={id} value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} required maxLength={64} />}
          </Field>
          <Field label={t("verify.expiresOn")}>
            {(id) => <input id={id} type="date" value={form.expiresOn} onChange={(e) => setForm({ ...form, expiresOn: e.target.value })} />}
          </Field>
        </div>
        <Field label={t("verify.codes")}>
          {(id) => <textarea id={id} value={form.codes} onChange={(e) => setForm({ ...form, codes: e.target.value })} required rows={6} />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        {message && <Alert kind="success">{message}</Alert>}
        <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
      </form>
    </Card>
  );
}

function RecallBatch() {
  const { t } = useI18n();
  const [form, setForm] = useState({ productId: "", batchNumber: "" });
  const [message, setMessage] = useState<string | null>(null);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!window.confirm(t("verify.recallConfirm"))) return;
    setMessage(null);
    const result = await action.run(() => api<{ recalled: number }>("/api/verify/recalls", {
      method: "POST", body: { productId: form.productId, batchNumber: form.batchNumber.trim() },
    }));
    if (result) setMessage(t("verify.recalled", { count: result.recalled }));
  }

  return (
    <Card title={t("verify.recallTitle")}>
      <form className="form" onSubmit={submit}>
        <Field label={t("inputs.product")}>
          {(id) => <ProductSelect id={id} value={form.productId} onChange={(productId) => setForm({ ...form, productId })} required />}
        </Field>
        <Field label={t("verify.batch")}>
          {(id) => <input id={id} value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} required />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        {message && <Alert kind="success">{message}</Alert>}
        <Button type="submit" variant="danger" pending={action.pending}>{t("verify.recall")}</Button>
      </form>
    </Card>
  );
}

type RegistryRow = { licenseNumber: string; businessName: string; district?: string; validUntil?: string };

export function parseRegistry(text: string): Array<RegistryRow | { error: number }> {
  const rows = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return rows.map((line, index) => {
    const [licenseNumber, businessName, district, validUntil] = line.split(",").map((part) => part.trim());
    if (!licenseNumber || !businessName) return { error: index + 1 };
    return {
      licenseNumber,
      businessName,
      ...(district ? { district } : {}),
      ...(validUntil ? { validUntil } : {}),
    };
  });
}

function ImportRegistry() {
  const { t } = useI18n();
  const [rows, setRows] = useState("");
  const [source, setSource] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    const parsed = parseRegistry(rows);
    const bad = parsed.find((row): row is { error: number } => "error" in row);
    if (bad) {
      action.setError(t("verify.importLineError", { line: bad.error }));
      return;
    }
    const result = await action.run(() => api<{ imported: number }>("/api/verify/registry", {
      method: "POST", body: { sellers: parsed, source: source.trim() || undefined },
    }));
    if (result) {
      setMessage(t("verify.imported", { count: result.imported }));
      setRows("");
    }
  }

  return (
    <Card title={t("verify.importTitle")}>
      <p className="muted small">{t("verify.importHelp")}</p>
      <form className="form" onSubmit={submit}>
        <Field label={t("verify.importRows")}>
          {(id) => <textarea id={id} value={rows} onChange={(e) => setRows(e.target.value)} required rows={6} placeholder="RAB-001, Agro Musanze, Musanze, 2027-12-31" />}
        </Field>
        <Field label={t("verify.source")}>
          {(id) => <input id={id} value={source} onChange={(e) => setSource(e.target.value)} maxLength={200} />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        {message && <Alert kind="success">{message}</Alert>}
        <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
      </form>
    </Card>
  );
}

export function ManageVerificationPage() {
  const { t } = useI18n();
  return (
    <Page title={t("verify.manageTitle")}>
      <p className="muted">{t("verify.manageDescription")}</p>
      <RegisterCodes />
      <RecallBatch />
      <ImportRegistry />
    </Page>
  );
}
