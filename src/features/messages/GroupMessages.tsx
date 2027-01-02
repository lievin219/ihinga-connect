import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { Alert, Button, Card, DataView, Empty } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { registerMessages, useI18n } from "../../i18n";
import { formatDateTime } from "../../lib/format";

registerMessages({
  en: {
    "messages.title": "Group messages",
    "messages.placeholder": "Write a message to the group",
    "messages.send": "Send",
    "messages.none": "No messages yet. Say hello to the group.",
  },
  rw: {
    "messages.title": "Ubutumwa bw'itsinda",
    "messages.placeholder": "Andikira itsinda ubutumwa",
    "messages.send": "Ohereza",
    "messages.none": "Nta butumwa buraza. Suhuza itsinda.",
  },
});

export type MessageContext = "group_order" | "input_group_order" | "cooperative";

interface Message {
  id: string;
  body: string;
  author: { id: string; fullName: string; role: string };
  createdAt: string;
}

const REFRESH_MS = 20_000;

/** Messages shared by everyone in an order or cooperative. */
export function GroupMessages({ context, id }: { context: MessageContext; id: string }) {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const path = `/api/messages/${context}/${id}`;
  const state = useApi<{ items: Message[] }>(path, { limit: 50 });
  const [body, setBody] = useState("");
  const action = useAction();
  const { reload } = state;

  useEffect(() => {
    const timer = window.setInterval(reload, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [reload]);

  async function send(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api(path, { method: "POST", body: { body: body.trim() } }), { success: t("feedback.sent") });
    if (result) {
      setBody("");
      reload();
    }
  }

  return (
    <Card title={t("messages.title")}>
      <form className="form" onSubmit={send}>
        <textarea aria-label={t("messages.placeholder")} placeholder={t("messages.placeholder")} value={body} onChange={(e) => setBody(e.target.value)} required maxLength={1000} rows={2} />
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <Button type="submit" pending={action.pending} disabled={!body.trim()}>{t("messages.send")}</Button>
      </form>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("messages.none")}</Empty> : (
          <div className="message-list">
            {data.items.map((message) => (
              <div key={message.id} className={`message ${message.author.id === user?.id ? "mine" : ""}`}>
                <p className="small"><strong>{message.author.fullName}</strong> <span className="muted">{t(`role.${message.author.role}`)} · {formatDateTime(message.createdAt, language)}</span></p>
                <p>{message.body}</p>
              </div>
            ))}
          </div>
        )}
      </DataView>
    </Card>
  );
}
