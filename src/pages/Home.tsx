import { Link } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Icon } from "../components/Icon";
import { useI18n } from "../i18n";
import { visibleItems } from "../nav";

export function Home() {
  const { t } = useI18n();
  const { user } = useAuth();
  const items = visibleItems(user?.role ?? null).filter((item) => item.descriptionKey);

  return (
    <section className="page home">
      {user ? (
        <div className="welcome">
          <div>
            <p className="welcome-role">{t(`role.${user.role}`)} · {user.district}</p>
            <h1>{t("home.welcome", { name: user.fullName.split(" ")[0] })}</h1>
          </div>
        </div>
      ) : (
        <div className="hero">
          <p className="hero-eyebrow">{t("app.tagline")}</p>
          <h1>{t("home.guestTitle")}</h1>
          <p className="hero-body">{t("home.guestBody")}</p>
          <div className="hero-actions">
            <Link to="/register" className="button button-primary button-large">{t("nav.register")}</Link>
            <Link to="/login" className="button button-on-dark button-large">{t("nav.signIn")}</Link>
          </div>
        </div>
      )}

      <h2 className="section-title">{t(user ? "home.yourTools" : "home.explore")}</h2>
      <div className="tile-grid">
        {items.map((item) => (
          <Link key={`${item.to}-${item.labelKey}`} to={item.to} className="tile">
            <span className="tile-icon"><Icon name={item.icon} size={24} /></span>
            <strong>{t(item.labelKey)}</strong>
            <span className="tile-text">{t(item.descriptionKey!)}</span>
          </Link>
        ))}
      </div>

      <div className="basic-phone">
        <span className="tile-icon"><Icon name="phone" size={22} /></span>
        <p>{t("home.basicPhone")}</p>
      </div>
    </section>
  );
}
