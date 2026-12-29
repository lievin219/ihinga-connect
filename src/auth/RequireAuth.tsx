import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { Role } from "../api/client";
import { Alert, BackLink } from "../components/ui";
import { useI18n } from "../i18n";
import { useAuth } from "./AuthContext";

export function RequireAuth({ roles, children }: { roles?: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  const { t } = useI18n();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  if (roles && !roles.includes(user.role)) {
    return (
      <section className="page">
        <BackLink />
        <Alert kind="warning">{t("state.forbidden")}</Alert>
      </section>
    );
  }
  return <>{children}</>;
}
