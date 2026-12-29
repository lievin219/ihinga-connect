import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Alert, BackLink } from "./components/ui";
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
import { ListingDetailPage, ListingsPage } from "./features/market/ListingPages";
import { EditListingPage, MyListingsPage, NewListingPage } from "./features/market/MyListings";
import { PricesPage, RequestsPage } from "./features/market/PricesAndRequests";
import { PriceAlertsPage } from "./features/market/PriceAlerts";
import { OrderDetailPage, OrdersPage } from "./features/orders";
import { PaymentsPage } from "./features/payments/PaymentsPage";
import { DriverProfilePage, JobDetailPage, JobsPage } from "./features/transport";
import { DisputeDetailPage, MyDisputesPage, TrustRecordPage } from "./features/trust";
import { InputOrderDetailPage, InputOrdersPage, InputsPage, ManageInputsPage, SellerPage, SellerProfilePage } from "./features/inputs";
import {
  ManageVerificationPage,
  MyReportsPage,
  ReportFakePage,
  ReportsQueuePage,
  VerifyPage,
} from "./features/verify/VerifyPages";
import {
  ArticlePage, ArticlesPage, AskPage, ManageAdvicePage, PestAlertsPage, PestQueuePage, PlantingsPage, QuestionPage, QuestionsPage,
} from "./features/advice";
import { CooperativePage, CooperativesPage } from "./features/cooperatives/CooperativePages";
import { FarmPage } from "./features/farm/FarmPage";
import { ConversationPage, InboxPage } from "./features/inbox";
import {
  AdminActionsPage, AdminOverviewPage, AdminPaymentsPage, AdminUsersPage, DisputeReviewPage, DriverReviewPage, HubsPage,
  SellerReviewPage, StatsPage,
} from "./features/admin";
import "./features/messages";
import { NotificationsPage } from "./features/notifications/NotificationsPage";

function NotFound() {
  const { t } = useI18n();
  return (
    <section className="page">
      <BackLink />
      <Alert kind="warning">{t("state.notFound")}</Alert>
    </section>
  );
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
        <Route path="/market" element={<ListingsPage />} />
        <Route path="/market/listings/:listingId" element={<ListingDetailPage />} />
        <Route path="/market/listings/:listingId/edit" element={<RequireAuth roles={["farmer"]}><EditListingPage /></RequireAuth>} />
        <Route path="/market/mine" element={<RequireAuth roles={["farmer"]}><MyListingsPage /></RequireAuth>} />
        <Route path="/market/new" element={<RequireAuth roles={["farmer"]}><NewListingPage /></RequireAuth>} />
        <Route path="/market/prices" element={<PricesPage />} />
        <Route path="/market/requests" element={<RequireAuth><RequestsPage /></RequireAuth>} />
        <Route path="/orders" element={<RequireAuth roles={["customer", "farmer", "admin"]}><OrdersPage /></RequireAuth>} />
        <Route path="/orders/:orderId" element={<RequireAuth><OrderDetailPage /></RequireAuth>} />
        <Route path="/payments" element={<RequireAuth><PaymentsPage /></RequireAuth>} />
        <Route path="/transport/jobs" element={<RequireAuth roles={["driver"]}><JobsPage /></RequireAuth>} />
        <Route path="/transport/jobs/:jobId" element={<RequireAuth><JobDetailPage /></RequireAuth>} />
        <Route path="/transport/profile" element={<RequireAuth roles={["driver"]}><DriverProfilePage /></RequireAuth>} />
        <Route path="/disputes" element={<RequireAuth><MyDisputesPage /></RequireAuth>} />
        <Route path="/disputes/:disputeId" element={<RequireAuth><DisputeDetailPage /></RequireAuth>} />
        <Route path="/people/:userId" element={<RequireAuth><TrustRecordPage /></RequireAuth>} />
        <Route path="/inputs" element={<InputsPage />} />
        <Route path="/inputs/sellers/:userId" element={<SellerPage />} />
        <Route path="/inputs/group-orders" element={<RequireAuth roles={["farmer", "input_seller"]}><InputOrdersPage /></RequireAuth>} />
        <Route path="/inputs/group-orders/:orderId" element={<RequireAuth><InputOrderDetailPage /></RequireAuth>} />
        <Route path="/inputs/shop" element={<RequireAuth roles={["input_seller"]}><SellerProfilePage /></RequireAuth>} />
        <Route path="/inputs/manage" element={<RequireAuth roles={["admin", "government", "government_agent"]}><ManageInputsPage /></RequireAuth>} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/verify/report" element={<RequireAuth><ReportFakePage /></RequireAuth>} />
        <Route path="/verify/reports/mine" element={<RequireAuth><MyReportsPage /></RequireAuth>} />
        <Route path="/verify/reports" element={<RequireAuth roles={["admin", "government", "government_agent"]}><ReportsQueuePage /></RequireAuth>} />
        <Route path="/verify/manage" element={<RequireAuth roles={["admin", "government"]}><ManageVerificationPage /></RequireAuth>} />
        <Route path="/admin" element={<RequireAuth roles={["admin"]}><AdminOverviewPage /></RequireAuth>} />
        <Route path="/admin/drivers" element={<RequireAuth roles={["admin"]}><DriverReviewPage /></RequireAuth>} />
        <Route path="/admin/sellers" element={<RequireAuth roles={["admin"]}><SellerReviewPage /></RequireAuth>} />
        <Route path="/admin/disputes" element={<RequireAuth roles={["admin"]}><DisputeReviewPage /></RequireAuth>} />
        <Route path="/admin/users" element={<RequireAuth roles={["admin"]}><AdminUsersPage /></RequireAuth>} />
        <Route path="/admin/payments" element={<RequireAuth roles={["admin"]}><AdminPaymentsPage /></RequireAuth>} />
        <Route path="/admin/hubs" element={<RequireAuth roles={["admin"]}><HubsPage /></RequireAuth>} />
        <Route path="/admin/actions" element={<RequireAuth roles={["admin"]}><AdminActionsPage /></RequireAuth>} />
        <Route path="/stats" element={<RequireAuth roles={["admin", "government"]}><StatsPage /></RequireAuth>} />
        <Route path="/inbox" element={<RequireAuth roles={["farmer", "customer", "admin"]}><InboxPage /></RequireAuth>} />
        <Route path="/inbox/:inquiryId" element={<RequireAuth><ConversationPage /></RequireAuth>} />
        <Route path="/market/alerts" element={<RequireAuth><PriceAlertsPage /></RequireAuth>} />
        <Route path="/farm" element={<RequireAuth roles={["farmer"]}><FarmPage /></RequireAuth>} />
        <Route path="/advice" element={<ArticlesPage />} />
        <Route path="/advice/articles/:articleId" element={<ArticlePage />} />
        <Route path="/advice/ask" element={<RequireAuth roles={["farmer"]}><AskPage /></RequireAuth>} />
        <Route path="/advice/pests" element={<PestAlertsPage />} />
        <Route path="/advice/pests/queue" element={<RequireAuth roles={["agronomist", "government_agent", "admin"]}><PestQueuePage /></RequireAuth>} />
        <Route path="/advice/questions" element={<RequireAuth><QuestionsPage /></RequireAuth>} />
        <Route path="/advice/questions/:questionId" element={<RequireAuth><QuestionPage /></RequireAuth>} />
        <Route path="/advice/plantings" element={<RequireAuth roles={["farmer"]}><PlantingsPage /></RequireAuth>} />
        <Route path="/advice/manage" element={<RequireAuth roles={["agronomist", "admin"]}><ManageAdvicePage /></RequireAuth>} />
        <Route path="/cooperatives" element={<RequireAuth><CooperativesPage /></RequireAuth>} />
        <Route path="/cooperatives/:cooperativeId" element={<RequireAuth><CooperativePage /></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
