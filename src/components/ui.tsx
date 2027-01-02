import { useId, type ButtonHTMLAttributes, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useI18n } from "../i18n";
import { errorMessage, type ApiState } from "../hooks/useApi";
import { ApiError } from "../api/client";
import { Icon } from "./Icon";

/**
 * Back navigation shown on every page except Home. With a path it goes there; otherwise it returns to the
 * previous page in the app, or to Home when the page was opened directly (a shared link, a refresh in a new tab).
 */
export function BackLink({ to }: { to?: string }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const label = <><Icon name="arrowLeft" size={18} />{t("action.back")}</>;
  if (to) return <Link to={to} className="back-link">{label}</Link>;
  // React Router gives the first entry of a browsing session the key "default": there is no in-app page behind it.
  const hasHistory = location.key !== "default";
  return (
    <button type="button" className="link-button back-link" onClick={() => (hasHistory ? navigate(-1) : navigate("/"))}>
      {label}
    </button>
  );
}

export function Page({ title, back = true, actions, children }: {
  title: string;
  /** A parent path to go back to, true (default) for the previous page, or false to hide the back link. */
  back?: string | boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="page">
      <header className="page-header">
        {back !== false && <BackLink to={typeof back === "string" ? back : undefined} />}
        <div className="page-title-row">
          <h1>{title}</h1>
          {actions && <div className="page-actions">{actions}</div>}
        </div>
      </header>
      {children}
    </section>
  );
}

export function Card({ title, children, footer, to }: { title?: ReactNode; children?: ReactNode; footer?: ReactNode; to?: string }) {
  const body = (
    <>
      {title && <h2 className="card-title">{title}</h2>}
      {children}
      {footer && <div className="card-footer">{footer}</div>}
    </>
  );
  return to ? <Link to={to} className="card card-link">{body}</Link> : <div className="card">{body}</div>;
}

export function Button({ variant = "primary", pending, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  pending?: boolean;
}) {
  const { t } = useI18n();
  return (
    <button type="button" {...props} className={`button button-${variant} ${props.className ?? ""}`} disabled={props.disabled || pending}>
      {pending ? <><span className="spinner" aria-hidden="true" />{t("state.saving")}</> : children}
    </button>
  );
}

export function Field({ label, hint, error, children }: {
  label: string;
  hint?: string;
  error?: string | null;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && <small className="hint">{hint}</small>}
      {error && <small className="field-error">{error}</small>}
    </div>
  );
}

export function Alert({ kind = "info", children }: { kind?: "info" | "success" | "error" | "warning"; children: ReactNode }) {
  const icon = ({ info: "info", success: "success", error: "error", warning: "alert" } as const)[kind];
  return (
    <div className={`alert alert-${kind}`} role={kind === "error" ? "alert" : "status"}>
      <Icon name={icon} />
      <div className="alert-body">{children}</div>
    </div>
  );
}

export function Loading() {
  const { t } = useI18n();
  return (
    <div className="loading" aria-live="polite" aria-busy="true">
      <span className="sr-only">{t("state.loading")}</span>
      {[0, 1, 2].map((index) => (
        <div key={index} className="skeleton-card" aria-hidden="true">
          <span className="skeleton skeleton-title" />
          <span className="skeleton skeleton-line" />
          <span className="skeleton skeleton-line short" />
        </div>
      ))}
    </div>
  );
}

export function Empty({ children }: { children?: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="empty">
      <span className="empty-icon"><Icon name="inbox" size={28} /></span>
      <p>{children ?? t("state.empty")}</p>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n();
  if (error instanceof ApiError && error.status === 404) {
    return <Alert kind="warning">{t("state.notFound")}</Alert>;
  }
  return (
    <Alert kind="error">
      {errorMessage(error, t)}{" "}
      {onRetry && <div className="alert-actions"><button type="button" className="button button-secondary button-small" onClick={onRetry}>{t("action.retry")}</button></div>}
    </Alert>
  );
}

/** Shows loading, error and offline states around data from useApi. */
export function DataView<T>({ state, children }: { state: ApiState<T>; children: (data: T) => ReactNode }) {
  const { t } = useI18n();
  if (state.data === undefined) {
    if (state.loading) return <Loading />;
    if (state.error) return <ErrorState error={state.error} onRetry={state.reload} />;
    return null;
  }
  return (
    <>
      {state.stale && <Alert kind="warning">{t("state.offline")}</Alert>}
      {children(state.data)}
    </>
  );
}

export function StatusBadge({ status, labelPrefix }: { status: string; labelPrefix?: string }) {
  const { t } = useI18n();
  const key = labelPrefix ? `${labelPrefix}.${status}` : `status.${status}`;
  const label = t(key);
  return <span className={`badge badge-${status}`}>{label === key ? status.replace(/_/g, " ") : label}</span>;
}

export function KeyValue({ items }: { items: Array<[string, ReactNode] | false | null | undefined> }) {
  return (
    <dl className="key-value">
      {items.filter(Boolean).map((item) => {
        const [label, value] = item as [string, ReactNode];
        return (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        );
      })}
    </dl>
  );
}

export function Tabs<T extends string>({ value, options, onChange }: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          className={value === option.value ? "tab active" : "tab"}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
