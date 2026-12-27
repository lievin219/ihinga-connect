import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { api, type Language, type Role, type User } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { DistrictSelect } from "../../components/DistrictSelect";
import { Alert, Button, Field, Page } from "../../components/ui";
import { useAction } from "../../hooks/useApi";
import { useI18n, type Translate } from "../../i18n";
import { normalizePhone } from "../../lib/phone";
import "./messages";

const SELF_SERVICE_ROLES: Role[] = ["farmer", "customer", "driver", "input_seller"];

function passwordProblem(password: string, t: Translate) {
  if (password.length < 12 || new TextEncoder().encode(password).length > 72) return t("auth.passwordShort");
  return null;
}

export function LoginPage() {
  const { t } = useI18n();
  const { login, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? {}) as { from?: string; message?: string; phone?: string };
  const [phone, setPhone] = useState(state.phone ?? "");
  const [password, setPassword] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const normalized = normalizePhone(phone);
    setPhoneError(normalized ? null : t("auth.phoneInvalid"));
    if (!normalized) return;
    const user = await action.run(() => login(normalized, password));
    if (user) navigate(state.from ?? "/", { replace: true });
  }

  return (
    <Page title={t("auth.loginTitle")}>
      {state.message && <Alert kind="success">{state.message}</Alert>}
      {sessionExpired && !state.message && <Alert kind="warning">{t("state.sessionExpired")}</Alert>}
      <form className="form" onSubmit={submit} noValidate>
        <Field label={t("field.phone")} hint={t("auth.phoneHint")} error={phoneError}>
          {(id) => <input id={id} type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />}
        </Field>
        <Field label={t("auth.password")}>
          {(id) => <input id={id} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <Button type="submit" pending={action.pending} className="button-block">{t("auth.signInButton")}</Button>
      </form>
      <p className="row-between small">
        <Link to="/forgot-password">{t("auth.forgot")}</Link>
        <span>{t("auth.noAccount")} <Link to="/register">{t("nav.register")}</Link></span>
      </p>
    </Page>
  );
}

export function RegisterPage() {
  const { t, language } = useI18n();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: "", phone: "", email: "", district: "", sector: "", password: "", confirm: "", role: "farmer" as Role, consent: false,
  });
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const action = useAction();
  const update = (field: keyof typeof form) => (value: string | boolean) => setForm((current) => ({ ...current, [field]: value }));

  async function submit(event: FormEvent) {
    event.preventDefault();
    const phone = normalizePhone(form.phone);
    const next = {
      phone: phone ? null : t("auth.phoneInvalid"),
      password: passwordProblem(form.password, t),
      confirm: form.password === form.confirm ? null : t("auth.passwordMismatch"),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean) || !form.consent) return;

    const result = await action.run(() => api("/api/auth/register", {
      method: "POST",
      body: {
        fullName: form.fullName.trim(),
        phone,
        email: form.email.trim(),
        district: form.district,
        sector: form.sector.trim() || undefined,
        password: form.password,
        role: form.role,
        preferredLanguage: language,
        acceptPrivacyPolicy: true,
      },
    }));
    if (result) navigate("/login", { state: { message: t("auth.registered"), phone: form.phone } });
  }

  return (
    <Page title={t("auth.registerTitle")}>
      <form className="form" onSubmit={submit} noValidate>
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="field-legend"><strong>{t("auth.iAm")}</strong></legend>
          {SELF_SERVICE_ROLES.map((role) => (
            <label key={role} className={`card choice ${form.role === role ? "choice-active" : ""}`}>
              <input type="radio" name="role" value={role} checked={form.role === role} onChange={() => update("role")(role)} />
              <span>
                <strong>{t(`role.${role}`)}</strong>
                <br />
                <span className="muted small">{t(`auth.roleHelp.${role}`)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <Field label={t("auth.fullName")}>
          {(id) => <input id={id} autoComplete="name" value={form.fullName} onChange={(e) => update("fullName")(e.target.value)} required maxLength={120} />}
        </Field>
        <Field label={t("field.phone")} hint={t("auth.phoneHint")} error={errors.phone}>
          {(id) => <input id={id} type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => update("phone")(e.target.value)} required />}
        </Field>
        <Field label={t("auth.email")} hint={t("auth.emailHint")}>
          {(id) => <input id={id} type="email" autoComplete="email" value={form.email} onChange={(e) => update("email")(e.target.value)} required />}
        </Field>
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={form.district} onChange={update("district")} required />}
        </Field>
        <Field label={t("field.sector")}>
          {(id) => <input id={id} value={form.sector} onChange={(e) => update("sector")(e.target.value)} maxLength={120} />}
        </Field>
        <Field label={t("auth.password")} hint={t("auth.passwordHint")} error={errors.password}>
          {(id) => <input id={id} type="password" autoComplete="new-password" value={form.password} onChange={(e) => update("password")(e.target.value)} required />}
        </Field>
        <Field label={t("auth.confirmPassword")} error={errors.confirm}>
          {(id) => <input id={id} type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => update("confirm")(e.target.value)} required />}
        </Field>
        <label className="checkbox">
          <input type="checkbox" checked={form.consent} onChange={(e) => update("consent")(e.target.checked)} required />
          <span>{t("auth.consent")}</span>
        </label>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <Button type="submit" pending={action.pending} disabled={!form.consent} className="button-block">{t("auth.registerButton")}</Button>
      </form>
      <p className="small">{t("auth.haveAccount")} <Link to="/login">{t("nav.signIn")}</Link></p>
    </Page>
  );
}

function useToken() {
  const [params] = useSearchParams();
  return params.get("token");
}

export function VerifyEmailPage() {
  const { t } = useI18n();
  const token = useToken();
  const [status, setStatus] = useState<"working" | "done" | "failed">("working");
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    api("/api/auth/verify-email", { method: "POST", body: { token } })
      .then(() => setStatus("done"))
      .catch((caught: Error) => {
        setError(caught.message);
        setStatus("failed");
      });
  }, [token]);

  return (
    <Page title={t("auth.verifyTitle")}>
      {!token && <Alert kind="error">{t("auth.missingToken")}</Alert>}
      {token && status === "working" && <p className="muted">{t("auth.verifying")}</p>}
      {status === "done" && <Alert kind="success">{t("auth.verified")}</Alert>}
      {status === "failed" && <Alert kind="error">{error}</Alert>}
      {(status === "failed" || !token) && <ResendVerification />}
      <Link to="/" className="button button-secondary">{t("nav.home")}</Link>
    </Page>
  );
}

function EmailRequest({ path, button, intro }: { path: string; button: string; intro?: string }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const [email, setEmail] = useState(user?.email ?? "");
  const [done, setDone] = useState<string | null>(null);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api<{ message: string }>(path, { method: "POST", body: { email: email.trim() } }));
    if (result) setDone(result.message);
  }

  return (
    <form className="form" onSubmit={submit}>
      {intro && <p>{intro}</p>}
      <Field label={t("auth.email")}>
        {(id) => <input id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />}
      </Field>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      {done && <Alert kind="success">{done}</Alert>}
      <Button type="submit" pending={action.pending}>{button}</Button>
    </form>
  );
}

function ResendVerification() {
  const { t } = useI18n();
  return (
    <>
      <h2>{t("auth.resendTitle")}</h2>
      <EmailRequest path="/api/auth/resend-verification" button={t("auth.resendButton")} />
    </>
  );
}

export function ForgotPasswordPage() {
  const { t } = useI18n();
  return (
    <Page title={t("auth.forgotTitle")} back="/login">
      <EmailRequest path="/api/auth/forgot-password" button={t("auth.resendButton")} intro={t("auth.forgotBody")} />
    </Page>
  );
}

function NewPasswordForm({ path, button, onDone }: { path: string; button: string; onDone: (message: string) => void }) {
  const { t } = useI18n();
  const token = useToken();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const action = useAction();

  if (!token) return <Alert kind="error">{t("auth.missingToken")}</Alert>;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const next = passwordProblem(password, t) ?? (password === confirm ? null : t("auth.passwordMismatch"));
    setProblem(next);
    if (next) return;
    const result = await action.run(() => api<{ message?: string }>(path, { method: "POST", body: { token, password } }));
    if (result) onDone(result.message ?? t("state.saved"));
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <Field label={t("auth.newPassword")} hint={t("auth.passwordHint")} error={problem}>
        {(id) => <input id={id} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />}
      </Field>
      <Field label={t("auth.confirmPassword")}>
        {(id) => <input id={id} type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />}
      </Field>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <Button type="submit" pending={action.pending}>{button}</Button>
    </form>
  );
}

export function ResetPasswordPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <Page title={t("auth.resetTitle")}>
      <NewPasswordForm
        path="/api/auth/reset-password"
        button={t("auth.resetButton")}
        onDone={(message) => navigate("/login", { state: { message } })}
      />
    </Page>
  );
}

export function AcceptInvitationPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <Page title={t("auth.inviteTitle")}>
      <p>{t("auth.inviteBody")}</p>
      <NewPasswordForm
        path="/api/auth/accept-invitation"
        button={t("auth.resetButton")}
        onDone={(message) => navigate("/login", { state: { message } })}
      />
    </Page>
  );
}

export function AccountPage() {
  const { t, setLanguage } = useI18n();
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({
    fullName: user!.fullName,
    district: user!.district,
    sector: user!.sector ?? "",
    preferredLanguage: user!.preferredLanguage,
  });
  const [saved, setSaved] = useState(false);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    const result = await action.run(() => api<{ user: User }>("/api/auth/me", {
      method: "PATCH",
      body: {
        fullName: form.fullName.trim(),
        district: form.district,
        sector: form.sector.trim() || null,
        preferredLanguage: form.preferredLanguage,
      },
    }));
    if (result) {
      setUser(result.user);
      setLanguage(result.user.preferredLanguage);
      setSaved(true);
    }
  }

  return (
    <Page title={t("auth.accountTitle")}>
      <p className="muted">{t(`role.${user!.role}`)} · {user!.phone}{user!.email ? ` · ${user!.email}` : ""}</p>
      {!user!.emailVerified && user!.email && (
        <Alert kind="warning">
          {t("auth.emailNotVerified")}
          <EmailRequest path="/api/auth/resend-verification" button={t("auth.resendVerification")} />
        </Alert>
      )}
      <form className="form" onSubmit={submit}>
        <Field label={t("auth.fullName")}>
          {(id) => <input id={id} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required maxLength={120} />}
        </Field>
        <Field label={t("field.district")}>
          {(id) => <DistrictSelect id={id} value={form.district} onChange={(district) => setForm({ ...form, district })} required />}
        </Field>
        <Field label={t("field.sector")}>
          {(id) => <input id={id} value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value })} maxLength={120} />}
        </Field>
        <Field label={t("language.label")}>
          {(id) => (
            <select id={id} value={form.preferredLanguage} onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value as Language })}>
              <option value="rw">{t("language.rw")}</option>
              <option value="en">{t("language.en")}</option>
            </select>
          )}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        {saved && <Alert kind="success">{t("auth.accountSaved")}</Alert>}
        <Button type="submit" pending={action.pending}>{t("action.save")}</Button>
      </form>
    </Page>
  );
}
