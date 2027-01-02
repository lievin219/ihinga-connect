import { Link } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { Button, DataView, Empty, Page } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDateTime } from "../../lib/format";
import { notificationLink, type NotificationData } from "./links";
import { refreshUnreadCount } from "./unread";
import "./messages";

export interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  data: NotificationData;
  read: boolean;
  smsStatus: string;
  createdAt: string;
}

interface NotificationList {
  items: Notification[];
  unreadCount: number;
}

export function NotificationsPage() {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const state = useApi<NotificationList>("/api/notifications", { limit: 50 });
  const action = useAction();

  async function markRead(notification: Notification) {
    if (notification.read || !state.data) return;
    state.setData({
      items: state.data.items.map((item) => (item.id === notification.id ? { ...item, read: true } : item)),
      unreadCount: Math.max(0, state.data.unreadCount - 1),
    });
    await api(`/api/notifications/${notification.id}/read`, { method: "POST" }).catch(() => undefined);
    refreshUnreadCount();
  }

  async function markAll() {
    const done = await action.run(() => api("/api/notifications/read-all", { method: "POST" }).then(() => true), { success: t("feedback.done") });
    if (done && state.data) {
      state.setData({ items: state.data.items.map((item) => ({ ...item, read: true })), unreadCount: 0 });
      refreshUnreadCount();
    }
  }

  return (
    <Page
      title={t("notifications.title")}
      actions={state.data && state.data.unreadCount > 0 && (
        <Button variant="secondary" onClick={markAll} pending={action.pending}>{t("notifications.markAll")}</Button>
      )}
    >
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("notifications.none")}</Empty> : (
          <div className="stack">
            {data.unreadCount > 0 && <p className="muted">{t("notifications.unread", { count: data.unreadCount })}</p>}
            {data.items.map((item) => {
              const link = notificationLink(item.data, user!.role);
              return (
                <article key={item.id} className={`card notification ${item.read ? "" : "unread"}`}>
                  <div className="row-between">
                    <strong>{item.title}</strong>
                    <span className="muted small">{formatDateTime(item.createdAt, language)}</span>
                  </div>
                  <p>{item.body}</p>
                  <div className="row">
                    {link && <Link to={link} onClick={() => markRead(item)} className="button button-secondary">{t("notifications.open")}</Link>}
                    {!item.read && !link && (
                      <button type="button" className="link-button" onClick={() => markRead(item)}>{t("notifications.markRead")}</button>
                    )}
                    {item.smsStatus === "sent" && <span className="muted small">{t("notifications.sms")}</span>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </DataView>
    </Page>
  );
}
