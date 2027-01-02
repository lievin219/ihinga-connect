import { useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../../api/client";
import { useAuth } from "../../auth/AuthContext";
import { Alert, Button, Card, DataView, Empty, Field, Page, StatusBadge } from "../../components/ui";
import { useAction, useApi } from "../../hooks/useApi";
import { useI18n } from "../../i18n";
import { formatDate, formatDateTime } from "../../lib/format";
import { TOPICS, type Article, type Question } from "./types";
import "./messages";

export function TopicSelect({ id, value, onChange, allowAny = true }: { id: string; value: string; onChange: (value: string) => void; allowAny?: boolean }) {
  const { t } = useI18n();
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {allowAny && <option value="">{t("advice.anyTopic")}</option>}
      {TOPICS.map((topic) => <option key={topic} value={topic}>{t(`advice.topic.${topic}`)}</option>)}
    </select>
  );
}

function ArticleCard({ article }: { article: Pick<Article, "id" | "title" | "topic" | "crop"> & { excerpt?: string } }) {
  const { t } = useI18n();
  return (
    <Card to={`/advice/articles/${article.id}`} title={article.title}>
      {article.excerpt && <p className="small">{article.excerpt}{article.excerpt.length >= 200 ? "…" : ""}</p>}
      <p className="muted small">{t(`advice.topic.${article.topic}`)}{article.crop && <> · {article.crop}</>}</p>
    </Card>
  );
}

export function ArticlesPage() {
  const { t, language } = useI18n();
  const { hasRole } = useAuth();
  const [draft, setDraft] = useState({ search: "", topic: "", language: language as string });
  const [filters, setFilters] = useState(draft);
  const state = useApi<{ items: Article[] }>("/api/advice/articles", { ...filters, limit: 50 });

  return (
    <Page title={t("advice.title")} actions={hasRole("farmer") && <Link to="/advice/ask" className="button button-primary">{t("advice.ask")}</Link>}>
      <form className="filters" role="search" onSubmit={(e) => { e.preventDefault(); setFilters(draft); }}>
        <Field label={t("advice.search")}>
          {(id) => <input id={id} type="search" value={draft.search} onChange={(e) => setDraft({ ...draft, search: e.target.value })} />}
        </Field>
        <Field label={t("advice.topic")}>
          {(id) => <TopicSelect id={id} value={draft.topic} onChange={(topic) => setDraft({ ...draft, topic })} />}
        </Field>
        <Field label={t("advice.language")}>
          {(id) => (
            <select id={id} value={draft.language} onChange={(e) => setDraft({ ...draft, language: e.target.value })}>
              <option value="">{t("advice.anyLanguage")}</option>
              <option value="rw">{t("language.rw")}</option>
              <option value="en">{t("language.en")}</option>
            </select>
          )}
        </Field>
        <Button type="submit">{t("action.search")}</Button>
      </form>
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("advice.noArticles")}</Empty> : (
          <div className="stack">{data.items.map((article) => <ArticleCard key={article.id} article={article} />)}</div>
        )}
      </DataView>
    </Page>
  );
}

export function ArticleBody({ text }: { text: string }) {
  return <div className="article-body">{text.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>;
}

export function ArticlePage() {
  const { articleId } = useParams();
  const { t, language } = useI18n();
  const state = useApi<{ article: Article }>(`/api/advice/articles/${articleId}`);
  return (
    <Page title={state.data?.article.title ?? t("advice.title")} back="/advice">
      <DataView state={state}>
        {({ article }) => (
          <article className="stack">
            <p className="muted small">
              {t(`advice.topic.${article.topic}`)}{article.crop && <> · {article.crop}</>}
              {article.reviewed && <> · ✓ {t("advice.reviewed")}</>}
              {article.publishedAt && <> · {formatDate(article.publishedAt, language)}</>}
            </p>
            <ArticleBody text={article.body ?? ""} />
          </article>
        )}
      </DataView>
    </Page>
  );
}

function Feedback({ questionId, onDone }: { questionId: string; onDone: (question: Question) => void }) {
  const { t } = useI18n();
  const action = useAction();
  async function send(resolved: boolean) {
    const result = await action.run(() => api<{ question: Question }>(`/api/advice/questions/${questionId}/feedback`, {
      method: "POST", body: { resolved },
    }));
    if (result) onDone(result.question);
  }
  return (
    <Card title={t("advice.solved")}>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <div className="row">
        <Button onClick={() => send(true)} disabled={action.pending}>{t("advice.yes")}</Button>
        <Button variant="secondary" onClick={() => send(false)} disabled={action.pending}>{t("advice.no")}</Button>
      </div>
    </Card>
  );
}

function QuestionOutcome({ question }: { question: Question }) {
  const { t } = useI18n();
  if (question.status === "escalated") return <Alert kind="info">{t("advice.escalated")}</Alert>;
  if (question.status === "resolved") return <Alert kind="success">{t("advice.thanks")}</Alert>;
  return null;
}

export function AskPage() {
  const { t } = useI18n();
  const [body, setBody] = useState("");
  const [cropName, setCropName] = useState("");
  const [result, setResult] = useState<{ question: Question; suggestedArticles: Array<Pick<Article, "id" | "title" | "topic" | "crop">> } | null>(null);
  const action = useAction();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const created = await action.run(() => api<NonNullable<typeof result>>("/api/advice/questions", {
      method: "POST", body: { body: body.trim(), cropName: cropName.trim() || undefined },
    }));
    if (created) setResult(created);
  }

  if (result) {
    const { question } = result;
    return (
      <Page title={t("advice.ask")} back="/advice/questions">
        <Card><p>{question.body}</p></Card>
        {question.status === "suggested" && result.suggestedArticles.length > 0 && (
          <>
            <h2>{t("advice.suggestionsTitle")}</h2>
            {result.suggestedArticles.map((article) => <ArticleCard key={article.id} article={article} />)}
            <Feedback questionId={question.id} onDone={(next) => setResult({ ...result, question: next })} />
          </>
        )}
        <QuestionOutcome question={question} />
      </Page>
    );
  }

  return (
    <Page title={t("advice.ask")} back="/advice">
      <p className="muted">{t("advice.askDescription")}</p>
      <form className="form" onSubmit={submit}>
        <Field label={t("advice.question")} hint={t("advice.questionHint")}>
          {(id) => <textarea id={id} value={body} onChange={(e) => setBody(e.target.value)} required minLength={5} maxLength={2000} />}
        </Field>
        <Field label={t("advice.crop")}>
          {(id) => <input id={id} value={cropName} onChange={(e) => setCropName(e.target.value)} maxLength={100} />}
        </Field>
        {action.error && <Alert kind="error">{action.error}</Alert>}
        <Button type="submit" pending={action.pending}>{t("advice.askButton")}</Button>
      </form>
    </Page>
  );
}

function QuestionCard({ question }: { question: Question }) {
  const { language } = useI18n();
  return (
    <Card to={`/advice/questions/${question.id}`} title={<StatusBadge status={question.status} labelPrefix="advice.status" />}>
      <p>{question.body}</p>
      <p className="muted small">
        {question.cropName && <>{question.cropName} · </>}
        {question.district && <>{question.district} · </>}
        {formatDateTime(question.createdAt, language)}
      </p>
    </Card>
  );
}

export function QuestionsPage() {
  const { t } = useI18n();
  const { hasRole } = useAuth();
  const adviser = hasRole("agronomist", "government_agent", "admin");
  const state = useApi<{ items: Question[] }>(adviser ? "/api/advice/questions/queue" : "/api/advice/questions/mine", { limit: 100 });
  return (
    <Page
      title={adviser ? t("advice.queue") : t("advice.myQuestions")}
      actions={hasRole("farmer") && <Link to="/advice/ask" className="button button-primary">{t("advice.ask")}</Link>}
    >
      <DataView state={state}>
        {(data) => data.items.length === 0 ? <Empty>{t("advice.noQuestions")}</Empty> : (
          <div className="stack">{data.items.map((question) => <QuestionCard key={question.id} question={question} />)}</div>
        )}
      </DataView>
    </Page>
  );
}

interface QuestionDetail {
  question: Question;
  answers: Array<{ id: string; body: string; author: { fullName: string; role: string }; createdAt: string }>;
  suggestedArticles: Article[];
}

function AnswerForm({ questionId, onDone }: { questionId: string; onDone: () => void }) {
  const { t } = useI18n();
  const [body, setBody] = useState("");
  const action = useAction();
  async function submit(event: FormEvent) {
    event.preventDefault();
    const result = await action.run(() => api(`/api/advice/questions/${questionId}/answers`, { method: "POST", body: { body: body.trim() } }), { success: t("feedback.sent") });
    if (result) {
      setBody("");
      onDone();
    }
  }
  return (
    <form className="form" onSubmit={submit}>
      <Field label={t("advice.answer")} hint={t("advice.answerHint")}>
        {(id) => <textarea id={id} value={body} onChange={(e) => setBody(e.target.value)} required minLength={2} maxLength={4000} />}
      </Field>
      {action.error && <Alert kind="error">{action.error}</Alert>}
      <Button type="submit" pending={action.pending}>{t("advice.sendAnswer")}</Button>
    </form>
  );
}

export function QuestionPage() {
  const { questionId } = useParams();
  const { t, language } = useI18n();
  const { user, hasRole } = useAuth();
  const state = useApi<QuestionDetail>(`/api/advice/questions/${questionId}`);
  return (
    <Page title={t("advice.questionTitle")} back="/advice/questions">
      <DataView state={state}>
        {({ question, answers, suggestedArticles }) => {
          const isOwner = question.farmerId === user!.id;
          return (
            <div className="stack">
              <Card title={<StatusBadge status={question.status} labelPrefix="advice.status" />}>
                <p>{question.body}</p>
                <p className="muted small">
                  {question.cropName && <>{question.cropName} · </>}
                  {question.district && <>{question.district} · </>}
                  {formatDateTime(question.createdAt, language)} · {t("advice.via", { channel: question.channel.toUpperCase() })}
                </p>
              </Card>
              {suggestedArticles.length > 0 && (
                <>
                  <h2>{t("advice.suggestionsTitle")}</h2>
                  {suggestedArticles.map((article) => <ArticleCard key={article.id} article={{ ...article, excerpt: article.body?.slice(0, 200) }} />)}
                </>
              )}
              {isOwner && question.status === "suggested" && <Feedback questionId={question.id} onDone={state.reload} />}
              {isOwner && <QuestionOutcome question={question} />}
              <h2>{t("advice.answers")}</h2>
              {answers.length === 0 ? <Empty>{t("advice.noAnswers")}</Empty> : answers.map((answer) => (
                <Card key={answer.id}>
                  <ArticleBody text={answer.body} />
                  <p className="muted small">{answer.author.fullName} · {t(`role.${answer.author.role}`)} · {formatDateTime(answer.createdAt, language)}</p>
                </Card>
              ))}
              {hasRole("agronomist", "government_agent") && !["resolved", "closed"].includes(question.status) && (
                <AnswerForm questionId={question.id} onDone={state.reload} />
              )}
            </div>
          );
        }}
      </DataView>
    </Page>
  );
}
