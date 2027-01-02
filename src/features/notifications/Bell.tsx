import { Link } from "react-router-dom";
import { useAuth } from "../../auth/AuthContext";
import { useI18n } from "../../i18n";
import { Icon } from "../../components/Icon";
import { useUnreadCount } from "./unread";
import "./messages";

export function NotificationBell() {
  const { user } = useAuth();
  const { t } = useI18n();
  const count = useUnreadCount(Boolean(user));
  if (!user) return null;
  return (
    <Link to="/notifications" aria-label={t("notifications.bell", { count })}>
      <Icon name="bell" size={22} />
      {count > 0 && <span className="notification-dot">{count > 99 ? "99+" : count}</span>}
    </Link>
  );
}
