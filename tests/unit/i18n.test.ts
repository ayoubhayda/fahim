import { describe, expect, it } from "vitest";
import { fmt, getMessages } from "@/lib/i18n";
import { defaultLocale, isLatin, isLocale, localeMeta, locales, pick } from "@/lib/i18n/config";

const dict = (l: (typeof locales)[number]) => getMessages(l) as unknown as Record<string, unknown>;
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("languages", () => {
  it("offers Darija, Arabic, French and English, and opens in English", () => {
    expect([...locales]).toEqual(["da", "ar", "fr", "en"]);
    expect(defaultLocale).toBe("en");
  });

  it("lays Arabic and Darija out right-to-left, French and English left-to-right", () => {
    expect(localeMeta.da.dir).toBe("rtl");
    expect(localeMeta.ar.dir).toBe("rtl");
    expect(localeMeta.fr.dir).toBe("ltr");
    expect(localeMeta.en.dir).toBe("ltr");
    expect(isLatin("fr") && isLatin("en") && !isLatin("da") && !isLatin("ar")).toBe(true);
  });

  it("recognises only its own language codes", () => {
    expect(isLocale("da")).toBe(true);
    expect(isLocale("es")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});

describe("messages", () => {
  const reference = Object.keys(dict("en")).sort();

  it.each(locales)("%s has every string, and only the known ones", (locale) => {
    expect(Object.keys(dict(locale)).sort()).toEqual(reference);
  });

  it.each(locales)("%s has no empty string", (locale) => {
    const empty = Object.entries(dict(locale)).filter(([, v]) => typeof v === "string" && v.trim() === "");
    expect(empty.map(([k]) => k)).toEqual([]);
  });

  it.each(locales)("%s uses the same {placeholders} as English", (locale) => {
    const en = dict("en");
    const mine = dict(locale);
    const different = Object.keys(en).filter((k) => typeof en[k] === "string" && typeof mine[k] === "string" && placeholders(en[k] as string).join() !== placeholders(mine[k] as string).join());
    expect(different).toEqual([]);
  });

  it("writes Darija and Arabic in Arabic script, French and English in Latin script", () => {
    const arabic = /[؀-ۿ]/;
    for (const key of ["send", "loginT", "sendCode"]) {
      expect(dict("da")[key], key).toMatch(arabic);
      expect(dict("ar")[key], key).toMatch(arabic);
      expect(dict("fr")[key], key).not.toMatch(arabic);
      expect(dict("en")[key], key).not.toMatch(arabic);
    }
  });

  it("keeps Darija distinct from Arabic", () => {
    const da = dict("da");
    const ar = dict("ar");
    const strings = Object.keys(da).filter((k) => typeof da[k] === "string");
    const same = strings.filter((k) => da[k] === ar[k]);
    expect(same.length / strings.length).toBeLessThan(0.35);
  });
});

describe("helpers", () => {
  it("fills placeholders and leaves unknown ones visible", () => {
    expect(fmt("{a} / {b}", { a: 1, b: "x" })).toBe("1 / x");
    expect(fmt("{a} {missing}", { a: 1 })).toBe("1 {missing}");
  });
  it("picks the right variant of catalogue text", () => {
    const v = { ar: "ع", fr: "F", en: "E" };
    expect(pick(v, "da")).toBe("ع");
    expect(pick(v, "ar")).toBe("ع");
    expect(pick(v, "fr")).toBe("F");
    expect(pick(v, "en")).toBe("E");
    expect(pick({ ar: "ع", fr: "F" }, "en")).toBe("F");
    expect(pick(null, "fr")).toBe("");
  });
});
