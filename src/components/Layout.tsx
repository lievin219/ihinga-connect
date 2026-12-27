import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n";
import { isPrimary, visibleItems } from "../nav";
import { headerExtras } from "./headerExtras";

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

export function Layout({ children }: { children: ReactNode }) {
  const { t, language, setLanguage } = useI18n();
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const online = useOnline();
  const items = visibleItems(user?.role ?? null);
  const primary = items.filter((item) => isPrimary(item, user?.role ?? null)).slice(0, 4);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="brand">
          <img src="/icon.svg" alt="" width={28} height={28} />
          <span>{t("app.name")}</span>
        </Link>
        <div className="topbar-actions">
          {headerExtras.map((Extra, index) => <Extra key={index} />)}
          <button
            type="button"
            className="lang-toggle"
            onClick={() => setLanguage(language === "rw" ? "en" : "rw")}
            aria-label={t("language.label")}
          >
            {language === "rw" ? "EN" : "RW"}
          </button>
          <button
            type="button"
            className="menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="main-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            ☰ <span className="sr-only">{t("nav.menu")}</span>
          </button>
        </div>
      </header>

      {menuOpen && (
        <nav id="main-menu" className="drawer" aria-label={t("nav.menu")}>
          {user && (
            <p className="drawer-user">
              <strong>{user.fullName}</strong>
              <span>{t(`role.${user.role}`)} · {user.district}</span>
            </p>
          )}
          <NavLink to="/" end>{t("nav.home")}</NavLink>
          {items.map((item) => <NavLink key={item.to} to={item.to}>{t(item.labelKey)}</NavLink>)}
          {user ? (
            <>
              <NavLink to="/account">{t("nav.profile")}</NavLink>
              <button type="button" className="link-button drawer-signout" onClick={logout}>{t("nav.signOut")}</button>
            </>
          ) : (
            <>
              <NavLink to="/login">{t("nav.signIn")}</NavLink>
              <NavLink to="/register">{t("nav.register")}</NavLink>
            </>
          )}
        </nav>
      )}

      {!online && <div className="offline-banner" role="status">{t("state.offline")}</div>}

      <main className="content">{children}</main>

      {primary.length > 0 && (
        <nav className="bottombar" aria-label={t("nav.menu")}>
          <NavLink to="/" end>{t("nav.home")}</NavLink>
          {primary.map((item) => <NavLink key={item.to} to={item.to}>{t(item.labelKey)}</NavLink>)}
        </nav>
      )}
    </div>
  );
}
