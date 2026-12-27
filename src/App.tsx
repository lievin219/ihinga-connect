import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Alert } from "./components/ui";
import { useI18n } from "./i18n";
import { Home } from "./pages/Home";

function NotFound() {
  const { t } = useI18n();
  return <Alert kind="warning">{t("state.notFound")}</Alert>;
}

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
