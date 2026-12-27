import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Alert } from "./components/ui";
import { useI18n } from "./i18n";
import { Home } from "./pages/Home";
import { RequireAuth } from "./auth/RequireAuth";
import {
  AcceptInvitationPage,
  AccountPage,
  ForgotPasswordPage,
  LoginPage,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from "./features/auth/pages";
import { NotificationsPage } from "./features/notifications/NotificationsPage";

function NotFound() {
  const { t } = useI18n();
  return <Alert kind="warning">{t("state.notFound")}</Alert>;
}

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
        <Route path="/account" element={<RequireAuth><AccountPage /></RequireAuth>} />
        <Route path="/notifications" element={<RequireAuth><NotificationsPage /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
