import type { Language } from "../api/client";

const locales: Record<Language, string> = { en: "en-RW", rw: "rw-RW" };

export function formatNumber(value: number | string | null | undefined, language: Language = "en") {
  if (value === null || value === undefined || value === "") return "–";
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  return new Intl.NumberFormat(locales[language], { maximumFractionDigits: 3 }).format(number);
}

export function formatRwf(value: number | string | null | undefined, language: Language = "en") {
  if (value === null || value === undefined || value === "") return "–";
  const number = Math.round(Number(value));
  return `${new Intl.NumberFormat(locales[language], { maximumFractionDigits: 0 }).format(number)} ${language === "rw" ? "Frw" : "RWF"}`;
}

/** Dates from the API come as YYYY-MM-DD (calendar dates) or ISO timestamps. */
export function formatDate(value: string | null | undefined, language: Language = "en") {
  if (!value) return "–";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locales[language], { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function formatDateTime(value: string | null | undefined, language: Language = "en") {
  if (!value) return "–";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locales[language], {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  }).format(date);
}

export function todayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
