import type { Currency, Locale, Snapshot, Transaction } from "@/lib/contracts";
import { exactSum, localDate, parseMoney } from "@/lib/finance";
import { localeTag, translate } from "@/lib/i18n";

export const today = (timezone = "Asia/Jerusalem") => localDate(timezone);
export const thisMonth = (timezone = "Asia/Jerusalem") => today(timezone).slice(0, 7);
export function minor(value: string, locale: Locale = "ar"): number {
  try {
    // Accept an ungrouped German decimal comma; never guess thousands separators.
    const trimmed = value.trim();
    if (locale === "de" && /^-?\d+,\d{1,2}$/.test(trimmed)) return parseMoney(trimmed.replace(",", "."));
    return parseMoney(value);
  }
  catch (error) {
    throw new Error(error instanceof Error && error.message.includes("large")
      ? translate(locale, "المبلغ أكبر من الحد المسموح.", "Amount exceeds the supported limit.")
      : translate(locale, "أدخل مبلغًا صحيحًا بمنزلتين عشريتين كحد أقصى.", "Enter an amount with up to two decimal places."));
  }
}
export function major(value: number, locale: Locale = "en") { const amount = (value / 100).toFixed(2); return locale === "de" ? amount.replace(".", ",") : amount; }
export function money(value: number, currency: Currency, locale: Locale) {
  return new Intl.NumberFormat(localeTag(locale), { style: "currency", currency, maximumFractionDigits: 2 }).format(value / 100);
}
export function dateLabel(value: string, locale: Locale, timezone = "Asia/Jerusalem") {
  // A ledger date is a calendar day, not an instant; do not shift it across time zones.
  const calendarDate = value.length === 10;
  return new Intl.DateTimeFormat(localeTag(locale), { day: "numeric", month: "short", timeZone: calendarDate ? "UTC" : timezone }).format(new Date(calendarDate ? `${value}T12:00:00Z` : value));
}
export function categoryLabel(data: Snapshot, id: string, locale: Locale) {
  const category = data.categories.find((c) => c.id === id);
  if (!category) return "—";
  const builtins = new Set(["salary", "freelance", "other-income", "groceries", "dining", "transport", "housing", "shopping", "health", "subscriptions", "education", "other"]);
  return builtins.has(category.id.split(":").at(-1)!) ? translate(locale, category.nameAr, category.name) : locale === "ar" ? category.nameAr : category.name;
}
export function sum(rows: Transaction[], kind: "income" | "expense") { return exactSum(rows.filter((r) => r.kind === kind).map((r) => r.amount)); }
export function monthlyRows(data: Snapshot, currency: Currency, account = "", months = 6) {
  return Array.from({ length: months }, (_, index) => {
    const d = new Date(`${thisMonth(data.profile.timezone)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - (months - index - 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    const rows = data.transactions.filter((row) => row.currency === currency && row.date.startsWith(key) && (!account || row.accountId === account));
    return { key, income: sum(rows, "income") / 100, expense: sum(rows, "expense") / 100 };
  });
}

// ---------------------------------------------------------------------------
// Numbers, months and ranges in the reader's own locale.
// An Arabic screen shows ٦٢٪ beside ٤٢٬٩٩١٫٠٠ ₪, not 62% beside them: every
// figure on a screen comes from Intl with the same locale tag as the amounts.

const numbers = (locale: Locale, options: Intl.NumberFormatOptions) => new Intl.NumberFormat(localeTag(locale), options);

/** A whole number in the locale's digits. `digits` pads a decorative step or day number, e.g. 01. */
export function whole(value: number, locale: Locale, digits = 1) {
  return numbers(locale, { maximumFractionDigits: 0, minimumIntegerDigits: digits }).format(value);
}

/** A percentage (62, not 0.62), rounded to a whole number. `signed` marks a change with + or −. */
export function percent(value: number, locale: Locale, signed = false) {
  if (!Number.isFinite(value)) return "—";
  return numbers(locale, { style: "percent", maximumFractionDigits: 0, signDisplay: signed ? "exceptZero" : "auto" }).format(Math.round(value) / 100);
}

/** An amount that is a change: +٥٠٫٠٠ ₪ / −١٩٥٫٠٠ ₪, with the sign where the locale puts it. */
export function signedMoney(value: number, currency: Currency, locale: Locale) {
  return numbers(locale, { style: "currency", currency, maximumFractionDigits: 2, signDisplay: "exceptZero" }).format(value / 100);
}

const calendarDay = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const day = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return day.toISOString().slice(0, 10) === value ? day : null;
};

/** "2026-12" → "ديسمبر ٢٠٢٦" / "December 2026". Anything else is shown as given. */
export function monthLabel(month: string, locale: Locale) {
  const day = calendarDay(`${month}-01`);
  return day ? new Intl.DateTimeFormat(localeTag(locale), { month: "long", year: "numeric", timeZone: "UTC" }).format(day) : month;
}

/** Two calendar days as one range, "١–٧ ديسمبر ٢٠٢٦". A date not yet complete or out of order is shown as typed. */
export function dateRange(from: string, to: string, locale: Locale) {
  const start = calendarDay(from);
  const end = calendarDay(to);
  if (!start || !end || start > end) return `${from} — ${to}`;
  return new Intl.DateTimeFormat(localeTag(locale), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).formatRange(start, end);
}

/** The arrow between "before" and "after" points the way the line is read. */
export const towards = (locale: Locale) => (locale === "ar" || locale === "he" ? "←" : "→");

type Noun = "account" | "transaction";
const nouns: Record<Noun, Record<Locale, Partial<Record<Intl.LDMLPluralRule, string>> & { other: string }>> = {
  account: {
    ar: { zero: "لا حسابات", one: "حساب واحد", two: "حسابان", few: "{n} حسابات", many: "{n} حسابًا", other: "{n} حساب" },
    en: { one: "{n} account", other: "{n} accounts" },
    he: { one: "חשבון אחד", other: "{n} חשבונות" },
    de: { one: "{n} Konto", other: "{n} Konten" },
  },
  transaction: {
    ar: { zero: "لا معاملات", one: "معاملة واحدة", two: "معاملتان", few: "{n} معاملات", many: "{n} معاملةً", other: "{n} معاملة" },
    en: { one: "{n} transaction", other: "{n} transactions" },
    he: { one: "תנועה אחת", other: "{n} תנועות" },
    de: { one: "{n} Transaktion", other: "{n} Transaktionen" },
  },
};

/** "٣ حسابات", "١١ حسابًا", "1 account": the noun agrees with the number in each language. */
export function countOf(noun: Noun, value: number, locale: Locale) {
  const forms = nouns[noun][locale];
  const rule = new Intl.PluralRules(localeTag(locale)).select(value);
  return (forms[rule] ?? forms.other).replace("{n}", whole(value, locale));
}
