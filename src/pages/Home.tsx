import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n";
import { visibleItems } from "../nav";

export function Home() {
  const { t } = useI18n();
  const { user } = useAuth();
  const items = visibleItems(user?.role ?? null).filter((item) => item.descriptionKey);

  return (
    <section className="page">
      {user ? (
        <h1>{t("home.welcome", { name: user.fullName.split(" ")[0] })}</h1>
      ) : (
        <div className="hero">
          <h1>{t("home.guestTitle")}</h1>
          <p>{t("home.guestBody")}</p>
          <div className="hero-actions">
            <Link to="/register" className="button button-primary">{t("nav.register")}</Link>
            <Link to="/login" className="button button-secondary">{t("nav.signIn")}</Link>
          </div>
        </div>
      )}

      <div className="tile-grid">
        {items.map((item) => (
          <Link key={item.to} to={item.to} className="tile">
            <strong>{t(item.labelKey)}</strong>
            <span>{t(item.descriptionKey!)}</span>
          </Link>
        ))}
      </div>

      <p className="muted basic-phone">{t("home.basicPhone")}</p>
    </section>
  );
}
