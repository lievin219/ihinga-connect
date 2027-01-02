import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n";
import { isPrimary, visibleItems } from "../nav";
import { headerExtras } from "./headerExtras";
import { Icon } from "./Icon";
import { ToastProvider } from "./Toast";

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
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const initials = user ? user.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join("") : "";

  return (
    <div className="app">
      <a href="#main" className="skip-link">{t("nav.skip")}</a>
      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand">
            <img src="/icon.svg" alt="" width={32} height={32} />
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
            {!user && <Link to="/login" className="topbar-signin">{t("nav.signIn")}</Link>}
            <button
              type="button"
              className="menu-toggle"
              aria-expanded={menuOpen}
              aria-controls="main-menu"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <Icon name={menuOpen ? "close" : "menu"} size={22} /> <span className="sr-only">{t("nav.menu")}</span>
            </button>
          </div>
        </div>
      </header>

      {primary.length > 0 && (
        <nav className="bottombar" aria-label={t("nav.main")}>
          <NavLink to="/" end><Icon name="home" size={22} /><span>{t("nav.home")}</span></NavLink>
          {primary.map((item) => (
            <NavLink key={item.to} to={item.to}><Icon name={item.icon} size={22} /><span>{t(item.labelKey)}</span></NavLink>
          ))}
        </nav>
      )}

      {menuOpen && (
        <>
          <div className="drawer-backdrop" onClick={() => setMenuOpen(false)} aria-hidden="true" />
          <nav id="main-menu" className="drawer" aria-label={t("nav.menu")}>
            {user && (
              <div className="drawer-user">
                <span className="avatar" aria-hidden="true">{initials}</span>
                <p>
                  <strong>{user.fullName}</strong>
                  <span>{t(`role.${user.role}`)} · {user.district}</span>
                </p>
              </div>
            )}
            <div className="drawer-links">
              <NavLink to="/" end><Icon name="home" />{t("nav.home")}</NavLink>
              {items.map((item) => <NavLink key={`${item.to}-${item.labelKey}`} to={item.to}><Icon name={item.icon} />{t(item.labelKey)}</NavLink>)}
            </div>
            <div className="drawer-links drawer-account">
              {user ? (
                <>
                  <NavLink to="/account"><Icon name="user" />{t("nav.profile")}</NavLink>
                  <button type="button" className="drawer-signout" onClick={logout}><Icon name="logout" />{t("nav.signOut")}</button>
                </>
              ) : (
                <>
                  <NavLink to="/login"><Icon name="user" />{t("nav.signIn")}</NavLink>
                  <NavLink to="/register"><Icon name="arrowRight" />{t("nav.register")}</NavLink>
                </>
              )}
            </div>
          </nav>
        </>
      )}

      {!online && <div className="offline-banner" role="status"><Icon name="wifiOff" size={18} />{t("state.offline")}</div>}

      <main className="content" id="main"><ToastProvider>{children}</ToastProvider></main>
    </div>
  );
}
