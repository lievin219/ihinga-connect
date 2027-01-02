import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { Alert, Button, Card, DataView, Empty, Field, Page } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDateTime } from "../../lib/format";
import type { Listing } from "../market/types";
import "./messages";

export interface Inquiry {
  id: string;
  listing: { id: string; cropName: string; isAvailable: boolean };
  buyer: { id: string; fullName: string };
  farmer: { id: string; fullName: string };
  lastMessageAt: string;
  lastMessage?: string;
  unread: boolean;
}

interface InquiryMessage {
  id: string;
  body: string;
  contactHidden: boolean;
  author: { id: string; fullName: string };
  createdAt: string;
}

const REFRESH_MS = 20_000;

export function InboxPage() {
  const { t, language } = useI18n();
  const { user } = useAuth();
  const state = useApi<{ items: Inquiry[] }>("/api/inquiries", { limit: 50 });
  return (
    <Page title={t("inbox.title")}>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("inbox.none")}</Empty> : (
          <div className="stack">
            {data.items.map((item) => {
              const other = item.farmer.id === user?.id ? item.buyer : item.farmer;
              return (
                <Card key={item.id} to={`/inbox/${item.id}`} title={<>
                  {t("inbox.about", { crop: item.listing.cropName })}
                  {item.unread && <> <span className="badge badge-open">{t("inbox.unread")}</span></>}
                </>}>
                  <p className="small">{t("inbox.with", { name: other.fullName })} · <span className="muted">{formatDateTime(item.lastMessageAt, language)}</span></p>
                  {item.lastMessage && <p className={item.unread ? "" : "muted"}>{item.lastMessage}</p>}
                </Card>
              );
            })}
          </div>
        )}
      </DataView>
    </Page>
  );
}

function Reply({ inquiryId, onSent }: { inquiryId: string; onSent: () => void }) {
  const { t } = useI18n();
  const [body, setBody] = useState("");
  const action = useAction();
  async function send(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api(`/api/inquiries/${inquiryId}/messages`, { method: "POST", body: { body: body.trim() } }), { success: t("feedback.sent") });
    if (result) {
      setBody("");
      onSent();
    }
  }
  return (
    <form className="form" onSubmit={send}>
      <textarea aria-label={t("inbox.write")} placeholder={t("inbox.write")} rows={2} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} required />
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <Button type="submit" pending={action.pending} disabled={!body.trim()}>{t("inbox.send")}</Button>
    </form>
  );
}

export function ConversationPage() {
  const { inquiryId } = useParams();
  const { t, language } = useI18n();
  const { user } = useAuth();
  const state = useApi<{ inquiry: Inquiry; messages: InquiryMessage[] }>(`/api/inquiries/${inquiryId}`);
  const { reload } = state;

  useEffect(() => {
    const timer = window.setInterval(reload, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [reload]);

  return (
    <Page title={state.data ? t("inbox.about", { crop: state.data.inquiry.listing.cropName }) : t("inbox.title")} back="/inbox">
      <DataView state={state}>
        {({ inquiry, messages }) => {
          const other = inquiry.farmer.id === user?.id ? inquiry.buyer : inquiry.farmer;
          const canWrite = user?.id === inquiry.buyer.id || user?.id === inquiry.farmer.id;
          return (
            <div className="stack">
              <p className="small">
                {t("inbox.with", { name: other.fullName })}
                {" · "}
                {inquiry.listing.isAvailable
                  ? <Link to={`/market/listings/${inquiry.listing.id}`}>{inquiry.listing.cropName}</Link>
                  : <span className="muted">{t("inbox.listingClosed")}</span>}
              </p>
              <div className="message-list">
                {messages.map((message) => (
                  <div key={message.id} className={`message ${message.author.id === user?.id ? "mine" : ""}`}>
                    <p className="small"><strong>{message.author.fullName}</strong> <span className="muted">{formatDateTime(message.createdAt, language)}</span></p>
                    <p>{message.body}</p>
                  </div>
                ))}
              </div>
              {messages.some((m) => m.contactHidden) && <Alert kind="info">{t("inbox.hidden")}</Alert>}
              {canWrite && <Reply inquiryId={inquiry.id} onSent={reload} />}
            </div>
          );
        }}
      </DataView>
    </Page>
  );
}

interface Contact { fullName: string; district: string; phone: string | null; phoneShared: boolean }

function AskFarmer({ listingId }: { listingId: string }) {
  const { t } = useI18n();
  const [body, setBody] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const action = useAction();
  async function send(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api<{ inquiryId: string }>("/api/inquiries", { method: "POST", body: { listingId, body: body.trim() } }));
    if (result) {
      setBody("");
      setSentTo(result.inquiryId);
    }
  }
  return (
    <form className="form" onSubmit={send}>
      <Field label={t("inbox.ask")} hint={t("inbox.askHint")}>
        {(id) => <textarea id={id} rows={2} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} required />}
      </Field>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      {sentTo && <Alert kind="success">{t("inbox.sent")} <Link to={`/inbox/${sentTo}`}>{t("inbox.open")}</Link></Alert>}
      <Button type="submit" variant="secondary" pending={action.pending} disabled={!body.trim()}>{t("inbox.send")}</Button>
    </form>
  );
}

/** On a listing: who the farmer is, the phone once it is shared, and a way to ask questions. */
export function ListingContact({ listing }: { listing: Listing }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const isOwner = user?.id === listing.farmer.id;
  const state = useApi<{ contact: Contact }>(user && !isOwner ? `/api/crops/${listing.id}/contact` : null);
  if (!user || isOwner) return null;
  return (
    <Card title={t("inbox.farmer")}>
      <DataView state={state}>
        {({ contact }) => (
          <>
            <p><strong>{contact.fullName}</strong> · {contact.district}</p>
            {contact.phoneShared && contact.phone
              ? <p>{t("inbox.phone")}: <a href={`tel:${contact.phone}`}>{contact.phone}</a></p>
              : <p className="muted small">{t("inbox.phoneLater")}</p>}
          </>
        )}
      </DataView>
      {user.role === "customer" && <AskFarmer listingId={listing.id} />}
    </Card>
  );
}
