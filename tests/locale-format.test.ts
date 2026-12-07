import { describe, expect, it } from "vitest";
import { countOf, dateRange, money, monthLabel, percent, signedMoney, towards, whole } from "@/components/finance/utils";
import type { Locale } from "@/lib/contracts";

// Strip the invisible direction marks Intl adds around signs, so the assertions read plainly.
const plain = (text: string) => text.replace(/[؜‎‏]/g, "");
const ARABIC_DIGITS = /[٠-٩]/;
const LATIN_DIGITS = /[0-9]/;

describe("one digit system per screen", () => {
  it("writes percentages, counts and step numbers in the same digits as amounts", () => {
    const amount = money(4_299_100, "ILS", "ar");
    expect(amount).toMatch(ARABIC_DIGITS);
    for (const text of [percent(62, "ar"), whole(14, "ar"), whole(1, "ar", 2), countOf("account", 3, "ar")]) {
      expect(text, text).toMatch(ARABIC_DIGITS);
      expect(text, text).not.toMatch(LATIN_DIGITS);
    }
    for (const locale of ["en", "he", "de"] as Locale[]) {
      expect(percent(62, locale)).toMatch(/62\s?%/);
      expect(whole(1, locale, 2)).toBe("01");
    }
  });

  it("rounds a share to a whole percent and never shows NaN", () => {
    expect(plain(percent(61.6, "en"))).toBe("62%");
    expect(plain(percent(0, "en"))).toBe("0%");
    expect(percent(Number.NaN, "en")).toBe("—");
    expect(percent(Infinity, "ar")).toBe("—");
  });

  it("signs a change, and leaves zero unsigned", () => {
    expect(plain(percent(-100, "en", true))).toBe("-100%");
    expect(plain(percent(9, "en", true))).toBe("+9%");
    expect(plain(percent(0, "en", true))).toBe("0%");
    expect(plain(signedMoney(5_000, "ILS", "en"))).toMatch(/^\+₪\s?50\.00$/);
    expect(plain(signedMoney(-19_500, "ILS", "en"))).toMatch(/^-₪\s?195\.00$/);
    expect(plain(signedMoney(5_000, "ILS", "ar"))).toContain("+");
    expect(signedMoney(5_000, "ILS", "ar")).toMatch(ARABIC_DIGITS);
  });
});

describe("months and date ranges", () => {
  it("names the month instead of showing 2026-12", () => {
    expect(monthLabel("2026-12", "en")).toBe("December 2026");
    expect(monthLabel("2026-12", "de")).toBe("Dezember 2026");
    expect(monthLabel("2026-12", "ar")).toContain("ديسمبر");
    expect(monthLabel("2026-12", "ar")).toMatch(ARABIC_DIGITS);
    expect(monthLabel("2026-12", "he")).toContain("דצמבר");
  });

  it("leaves anything that is not a month as it was given", () => {
    expect(monthLabel("2026-13", "en")).toBe("2026-13");
    expect(monthLabel("", "en")).toBe("");
  });

  it("shows two days as one readable range, without shifting either across a time zone", () => {
    // English follows the app's en-IL tag: day before month.
    expect(dateRange("2026-12-01", "2026-12-07", "en")).toBe("1–7 December 2026");
    expect(dateRange("2026-11-30", "2026-12-01", "de")).toMatch(/^30\. November\s–\s1\. Dezember 2026$/); // thin spaces
    expect(dateRange("2026-12-01", "2026-12-07", "ar")).toBe("١–٧ ديسمبر ٢٠٢٦");
    expect(dateRange("2026-12-01", "2026-12-07", "he")).toBe("1–7 בדצמבר 2026");
  });

  it("shows an unfinished or reversed range as typed, so the form's own error can explain it", () => {
    expect(dateRange("2026-12-07", "2026-12-01", "en")).toBe("2026-12-07 — 2026-12-01");
    expect(dateRange("2026-02-30", "2026-03-01", "en")).toBe("2026-02-30 — 2026-03-01");
    expect(dateRange("", "2026-03-01", "en")).toBe(" — 2026-03-01");
  });

  it("points the arrow the way each language is read", () => {
    expect([towards("ar"), towards("he"), towards("en"), towards("de")]).toEqual(["←", "←", "→", "→"]);
  });
});

describe("a noun that agrees with its number", () => {
  it.each<[number, string]>([
    [0, "لا حسابات"],
    [1, "حساب واحد"],
    [2, "حسابان"],
    [3, "٣ حسابات"],
    [11, "١١ حسابًا"],
    [100, "١٠٠ حساب"],
  ])("Arabic: %i accounts → %s", (n, expected) => {
    expect(countOf("account", n, "ar")).toBe(expected);
  });

  it("in English, Hebrew and German", () => {
    expect(countOf("account", 1, "en")).toBe("1 account");
    expect(countOf("account", 3, "en")).toBe("3 accounts");
    expect(countOf("transaction", 1, "en")).toBe("1 transaction");
    expect(countOf("transaction", 53, "en")).toBe("53 transactions");
    expect(countOf("account", 1, "he")).toBe("חשבון אחד");
    expect(countOf("account", 2, "he")).toBe("2 חשבונות");
    expect(countOf("transaction", 1, "de")).toBe("1 Transaktion");
    expect(countOf("transaction", 1_200, "de")).toBe("1.200 Transaktionen");
    expect(countOf("transaction", 53, "ar")).toBe("٥٣ معاملةً");
  });
});
