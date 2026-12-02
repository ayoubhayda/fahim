/**
 * What the voice is given to read, for Arabic and Darija.
 *
 * The speech model reads digits badly in Arabic script (a price comes out as another number, a phone
 * number as noise), so every figure is written out in words here, the way it is said aloud: Modern
 * Standard Arabic for Arabic, Moroccan words for Darija. In Darija it also reads some everyday words
 * with an Egyptian accent (the letter qaf as a glottal stop: "te'dar" for تقدر), so those words are
 * given the vowel marks that make it say them the Moroccan way.
 *
 * Every form here was checked on the voice Fahim uses: the clip transcribed back, and its sounds read
 * by a phoneme recogniser (see docs/decisions.md, Voice). French and English are read well as they are and are returned untouched.
 *
 * Pure functions, no network. Only the text sent to the voice changes: the screen keeps its digits.
 */
import type { Locale } from "@/lib/i18n/config";

type Lang = "ar" | "da";

/* ───────────── Modern Standard Arabic ───────────── */

// The forms people say after "from", "in" and "to" (ثلاثين, مئتين), in their pause form. They carry their vowel
// marks: left bare, the voice slips into a colloquial reading ("miteen", "alfeen") and now and then garbles a price.
const AR_UNITS = ["صِفْر", "وَاحِد", "اِثْنَيْن", "ثَلَاثَة", "أَرْبَعَة", "خَمْسَة", "سِتَّة", "سَبْعَة", "ثَمَانِيَة", "تِسْعَة", "عَشَرَة"];
/** 3 to 10 in front of a feminine noun: خمس دقائق, ثماني سنوات. */
const AR_UNITS_FEM = ["", "", "", "ثَلَاث", "أَرْبَع", "خَمْس", "سِتّ", "سَبْع", "ثَمَانِي", "تِسْع", "عَشْر"];
const AR_TENS = ["", "", "عِشْرِين", "ثَلَاثِين", "أَرْبَعِين", "خَمْسِين", "سِتِّين", "سَبْعِين", "ثَمَانِين", "تِسْعِين"];
const AR_HUNDREDS = ["", "مِئَة", "مِئَتَيْن", "ثَلَاثُمِئَة", "أَرْبَعُمِئَة", "خَمْسُمِئَة", "سِتُّمِئَة", "سَبْعُمِئَة", "ثَمَانُمِئَة", "تِسْعُمِئَة"];

function arBelow100(n: number, fem: boolean): string {
  if (n <= 10) return fem && n >= 3 ? AR_UNITS_FEM[n] : AR_UNITS[n];
  if (n === 11) return fem ? "إِحْدَى عَشْرَة" : "أَحَدَ عَشَر";
  if (n === 12) return fem ? "اِثْنَتَا عَشْرَة" : "اِثْنَا عَشَر";
  if (n < 20) return fem ? `${AR_UNITS_FEM[n - 10]}َ عَشْرَة` : `${AR_UNITS[n - 10]}َ عَشَر`;
  const unit = n % 10;
  if (!unit) return AR_TENS[n / 10];
  return `${fem && unit >= 3 ? AR_UNITS_FEM[unit] : AR_UNITS[unit]} وَ${AR_TENS[Math.floor(n / 10)]}`;
}

function arBelow1000(n: number, fem = false): string {
  const parts: string[] = [];
  if (n >= 100) parts.push(AR_HUNDREDS[Math.floor(n / 100)]);
  if (n % 100) parts.push(arBelow100(n % 100, fem));
  return parts.join(" وَ");
}

/** "three thousand", "two hundred and fifty-nine thousand": the counted noun changes with the number. */
function arGroup(k: number, one: string, two: string, few: string, many: string): string {
  if (k === 1) return one;
  if (k === 2) return two;
  const words = k === 200 ? "مِئَتَيْ" : arBelow1000(k);
  return `${words} ${k % 100 >= 3 && k % 100 <= 10 ? few : many}`;
}

function arInt(n: number, fem = false): string {
  if (n < 1000) return n === 0 ? AR_UNITS[0] : arBelow1000(n, fem);
  const parts: string[] = [];
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;
  if (millions) parts.push(arGroup(millions, "مِلْيُون", "مِلْيُونَيْن", "مَلَايِين", "مِلْيُون"));
  if (thousands) parts.push(arGroup(thousands, "أَلْف", "أَلْفَيْن", "آلَاف", "أَلْف"));
  if (rest) parts.push(arBelow1000(rest, fem));
  return parts.join(" وَ");
}

const AR_HOURS = ["", "الواحدة", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة", "الحادية عشرة", "الثانية عشرة"];

function arTime(h: number, m: number, bare: boolean): string {
  const hour = AR_HOURS[h % 12 || 12];
  const minutes = m === 0 ? "" : m === 30 ? " والنصف" : m === 15 ? " والربع" : ` وَ${arInt(m, true)} دقيقة`;
  const part = h === 0 ? "بعد منتصف الليل" : h < 12 ? "صباحا" : h === 12 ? "ظهرا" : h < 18 ? "بعد الزوال" : "مساء";
  return bare ? `${hour}${minutes}` : `${hour}${minutes} ${part}`;
}

/* ───────────── Moroccan Darija ───────────── */

// Left without vowel marks on purpose: the voice says these the Moroccan way as they are, and marks made it stumble.
const DA_UNITS = ["زيرو", "واحد", "جوج", "تلاتة", "ربعة", "خمسة", "ستة", "سبعة", "تمنية", "تسعود", "عشرة", "حداش", "طناش", "تلطاش", "ربعطاش", "خمسطاش", "سطاش", "سبعطاش", "تمنطاش", "تسعطاش"];
const DA_TENS = ["", "", "عشرين", "تلاتين", "ربعين", "خمسين", "ستين", "سبعين", "تمانين", "تسعين"];
const DA_HUNDREDS = ["", "مية", "ميتين", "تلتمية", "ربعمية", "خمسمية", "ستمية", "سبعمية", "تمنمية", "تسعمية"];
/** 3 to 10 in front of "thousand": telt alaf, reb3 alaf… */
const DA_SHORT = ["", "", "", "تلت", "ربع", "خمس", "ست", "سبع", "تمن", "تسع", "عشر"];

function daBelow1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) parts.push(DA_HUNDREDS[Math.floor(n / 100)]);
  const rest = n % 100;
  if (rest > 0 && rest < 20) parts.push(DA_UNITS[rest]);
  else if (rest >= 20) parts.push(rest % 10 ? `${rest % 10 === 2 ? "تنين" : DA_UNITS[rest % 10]} و${DA_TENS[Math.floor(rest / 10)]}` : DA_TENS[rest / 10]);
  return parts.join(" و");
}

/** A number in front of the noun it counts: 11 to 19 gain an "r" (hdasher alf). */
function daCounting(k: number): string {
  const words = daBelow1000(k);
  return k % 100 >= 11 && k % 100 <= 19 ? `${words}ر` : words;
}

function daInt(n: number, short = false): string {
  if (short && n >= 3 && n <= 10) return DA_SHORT[n];
  if (n < 1000) return n === 0 ? DA_UNITS[0] : daBelow1000(n);
  const parts: string[] = [];
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1000);
  const rest = n % 1000;
  if (millions) parts.push(millions === 1 ? "مليون" : millions === 2 ? "جوج مليون" : millions <= 10 ? `${DA_UNITS[millions]} دالمليون` : `${daCounting(millions)} مليون`);
  if (thousands) parts.push(thousands === 1 ? "ألف" : thousands === 2 ? "ألفين" : thousands <= 10 ? `${DA_SHORT[thousands]} آلاف` : `${daCounting(thousands)} ألف`);
  if (rest) parts.push(daBelow1000(rest));
  return parts.join(" و");
}

const DA_HOURS = ["", "الوحدة", "الجوج", "التلاتة", "الربعة", "الخمسة", "الستة", "السبعة", "التمنية", "التسعود", "العشرة", "الحداش", "الطناش"];

function daTime(h: number, m: number, bare: boolean): string {
  const hour = DA_HOURS[h % 12 || 12];
  const minutes = m === 0 ? "" : m === 30 ? " ونص" : m === 15 ? " وربع" : ` و${daInt(m)}`;
  const part = h < 5 ? "ديال الليل" : h < 12 ? "ديال الصباح" : h === 12 ? "ديال النهار" : h < 19 ? "ديال العشية" : "ديال الليل";
  return bare ? `${hour}${minutes}` : `${hour}${minutes} ${part}`;
}

/* ───────────── shared ───────────── */

type Words = {
  int: (n: number, short?: boolean) => string;
  time: (h: number, m: number, bare: boolean) => string;
  /** The reply already says which part of the day it is, right after the time. */
  dayPart: RegExp;
  /** Nouns in front of which 3 to 10 take their short form: feminine nouns in Arabic (خمس دقائق), the everyday plurals in Darija (ست سنين). */
  short: RegExp;
  /** Between the pairs of a phone number. */
  phoneJoin: string;
  point: string;
  percent: string;
  to: string;
  plus: string;
  allDay: string;
  fourByFour: string;
  months: string[];
  /** Units written in Latin letters or abbreviated, longest first. */
  units: Array<[RegExp, string]>;
};

// Moroccan month names, the same in Arabic and Darija.
const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "ماي", "يونيو", "يوليوز", "غشت", "شتنبر", "أكتوبر", "نونبر", "دجنبر"];

const after = (unit: string) => new RegExp(`(\\d)\\s*${unit}(?![A-Za-z\\u0621-\\u064A])`, "g");

const WORDS: Record<Lang, Words> = {
  ar: {
    int: arInt,
    time: arTime,
    dayPart: /^\s*(?:صباحا|مساء|ظهرا|ليلا|زوالا|بعد\s+(?:الزوال|الظهر)|(?:في|من)\s+(?:الصباح|المساء|الليل))/,
    short: /^\s*(?:دقيقة|دقائق|ساعة|ساعات|سنة|سنوات|ثانية|ثوان|ثواني|مرة|مرات|سيارة|سيارات|محطة|محطات|درجة|درجات)(?![\u0621-\u064A])/,
    phoneJoin: " ",
    point: "فَاصِلَة",
    percent: "بالمئة",
    to: "إلى",
    plus: "زائد",
    allDay: "على مدار الساعة طيلة أيام الأسبوع",
    fourByFour: "أربعة في أربعة",
    months: MONTHS,
    units: [
      [after("(?:MAD|DH|Dhs?|dhs?)\\s*/\\s*kWh"), "$1 درهم للكيلوواط ساعة"],
      [after("(?:MAD|DH|Dhs?|dhs?)\\s*/\\s*min"), "$1 درهم للدقيقة"],
      [after("kWh"), "$1 كيلوواط ساعة"],
      [after("kW"), "$1 كيلوواط"],
      [after("(?:km\\s*/\\s*h|كلم\\s*/\\s*س)"), "$1 كيلومتر في الساعة"],
      [after("(?:km|كلم)"), "$1 كيلومتر"],
      [after("(?:hp|ch|cv|HP|CH|CV)"), "$1 حصان"],
      [after("(?:MAD|DH|Dhs?|dhs?)"), "$1 درهم"],
      [after("min"), "$1 دقيقة"],
      [after("(?:kg|كلغ|كغ)"), "$1 كيلوغرام"],
      [after("Nm"), "$1 نيوتن متر"],
      [after("mm"), "$1 ميليمتر"],
      [after("[lL]"), "$1 لتر"],
      [after("s"), "$1 ثانية"],
      [/(\d)\s*%/g, "$1 بالمئة"],
    ],
  },
  da: {
    int: daInt,
    time: daTime,
    dayPart: /^\s*(?:(?:ديال|دال|د|ف|في)\s*)?(?:الصباح|الصبح|العشية|الليل|النهار)/,
    short: /^\s*(?:سنين|شهور|أيام|ايام|يام|دقايق|سوايع|مرات)(?![\u0621-\u064A])/,
    phoneJoin: "، ",
    point: "فاصلة",
    percent: "فالمية",
    to: "حتى ل",
    plus: "زائد",
    allDay: "ليل ونهار، السيمانة كاملة",
    fourByFour: "كاط كاط",
    months: MONTHS,
    units: [
      [after("(?:MAD|DH|Dhs?|dhs?)\\s*/\\s*kWh"), "$1 درهم للكيلوواط ساعة"],
      [after("(?:MAD|DH|Dhs?|dhs?)\\s*/\\s*min"), "$1 درهم للدقيقة"],
      [after("kWh"), "$1 كيلوواط ساعة"],
      [after("kW"), "$1 كيلوواط"],
      [after("(?:km\\s*/\\s*h|كلم\\s*/\\s*س)"), "$1 كيلومتر فالساعة"],
      [after("(?:km|كلم)"), "$1 كيلومتر"],
      [after("(?:hp|ch|cv|HP|CH|CV)"), "$1 حصان"],
      [after("(?:MAD|DH|Dhs?|dhs?)"), "$1 درهم"],
      [after("min"), "$1 دقيقة"],
      [after("(?:kg|كلغ|كغ)"), "$1 كيلو"],
      [after("Nm"), "$1 نيوتن متر"],
      [after("mm"), "$1 ميليمتر"],
      [after("[lL]"), "$1 ليترو"],
      [after("s"), "$1 ثانية"],
      [/(\d)\s*%/g, "$1 فالمية"],
    ],
  },
};

const EASTERN = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";

/** A whole or decimal figure: "259 900", "259,900", "18600", "60.5", "14,2". */
function numberWords(raw: string, w: Words, short: boolean): string {
  if (/^\d{1,3}(?:[ \u00a0\u202f.,]\d{3})+$/.test(raw)) return w.int(Number(raw.replace(/\D/g, "")), short);
  const [whole, frac] = raw.split(/[.,]/);
  if (frac === undefined) return w.int(Number(whole), short);
  // "0.05" is read digit by digit after the point; "60.5" and "74.88" as a number.
  const tail = frac.startsWith("0") ? [...frac].map((d) => w.int(Number(d))).join(" ") : w.int(Number(frac));
  return `${w.int(Number(whole))} ${w.point} ${tail}`;
}

/**
 * A Moroccan phone number, said two digits at a time. The words go bare here, and in Arabic without commas:
 * a list of marked numbers separated by commas made the voice babble before the last pair, one time in two.
 */
function phoneWords(digits: string, w: Words): string {
  const say = (n: number) => w.int(n).replace(/[\u064B-\u0652]/g, "");
  const pairs = digits.match(/\d{2}/g) ?? [];
  return pairs.map((p) => (p[0] === "0" ? `${say(0)} ${say(Number(p[1]))}` : say(Number(p)))).join(w.phoneJoin);
}

/* ───────────── Darija: words the voice says with the wrong accent ───────────── */

const SUKUN = "ْ";
const FATHA = "َ";
const KASRA = "ِ";
const MARKED = /[ً-ْ]/;

/** Everyday words, written with the marks that make the voice say them the Moroccan way. */
const DA_SAID: Record<string, string> = {
  بزاف: "بَزّاف",
  دقيقة: "دْقِيقة",
  الدقيقة: "الدّْقِيقة",
  دقايق: "دقَايق",
  الدقايق: "الدّقَايق",
  دقائق: "دقَائق",
  وقت: "وَقْت",
  الوقت: "الوَقْت",
  طريق: "طْرِيقْ",
  الطريق: "الطّْرِيقْ",
  تطبيق: "تَطْبِيقْ",
  التطبيق: "التَّطْبِيقْ",
  الحق: "الحَقّ",
  تقريبا: "تَقْرِيبا",
  باقي: "بَاقِي",
  باقية: "بَاقْية",
  باقين: "بَاقِين",
  واقف: "وَاقِف",
  واقفة: "وَاقْفة",
  واقفين: "وَاقْفين",
  وقف: "وْقَف",
  وقفي: "وَقْفي",
  وقفو: "وَقْفو",
  وقفت: "وْقَفْت",
  وقفتي: "وْقَفْتي",
  قدرت: "قْدَرْت",
  قدرتي: "قْدَرْتي",
  قدرنا: "قْدَرْنا",
  قدرتو: "قْدَرْتو",
  تقلق: "تْقَلَّق",
  تقلقش: "تْقَلَّقْش",
  تقلقي: "تْقَلّْقي",
  تقلقيش: "تْقَلّْقِيش",
  بغيت: "بغِيت",
  بغيتي: "بغِيتي",
  بغينا: "بغِينا",
  بغيتو: "بغِيتو",
  // "To say" is said with a g in Morocco (gal, gul), never with the Egyptian glottal stop.
  قال: "گال",
  قالت: "گالت",
  قالو: "گالو",
  قلت: "گلت",
  قلتي: "گلتي",
  قلنا: "گلنا",
  قول: "گول",
  قولي: "گولي",
  قولو: "گولو",
};

/** Verbs with their person in front (كنقدر، تقدرو، ما نقدرش): "can", "stop", "say", "drive". */
const DA_VERB = /^(ك)?([نتي])(قدر|وقف|قول|سوق)(و|ي)?(ش)?$/;

function daVerb(_all: string, k: string | undefined, person: string, stem: string, ending: string | undefined, not: string | undefined): string {
  const front = `${k ? `ك${FATHA}` : ""}${person}${SUKUN}`;
  const tail = `${ending ?? ""}${not ?? ""}`;
  if (stem === "قول") return `${front}گول${tail}`;
  if (stem === "سوق") return `${front}سوگ${tail}`;
  if (stem === "وقف") return `${front}وَقَّف${ending ? "" : not ? SUKUN : ""}${tail}`;
  // nqder, kanqder, ma nqdersh; with an ending the vowel moves: nqedru, tqedri.
  return ending ? `${front}قَدْر${tail}` : `${front}قْدَر${not ? SUKUN : ""}${tail}`;
}

/** One Darija word, as the voice should be given it. */
function daWord(word: string): string {
  if (MARKED.test(word)) return word;
  for (const lead of ["", "و", "ف", "ب", "ل", "وف", "وب", "ول"]) {
    if (!word.startsWith(lead) || word.length <= lead.length) continue;
    const rest = word.slice(lead.length);
    const said = DA_SAID[rest];
    if (said) return lead + said;
    if (lead.length < 2 && lead !== "ف" && lead !== "ب" && lead !== "ل" && DA_VERB.test(rest)) return lead + rest.replace(DA_VERB, daVerb);
  }
  // Any other qaf that opens a long syllable (لقيتي، بقات، بقى) is kept a qaf by marking its vowel.
  return word.replace(/ق(?=[يىا])/g, (q, at: number, whole: string) => `${q}${whole[at + 1] === "ي" ? KASRA : FATHA}`);
}

function darijaSounds(text: string): string {
  return text.replace(/[ء-ْگ]+/g, daWord);
}

/**
 * The text handed to the voice. Arabic and Darija: digits become words, and units written in Latin
 * letters become Arabic words; Darija words the voice mispronounces get their vowel marks.
 * Other languages are returned unchanged.
 */
export function spokenText(text: string, locale: Locale): string {
  if (locale !== "ar" && locale !== "da") return text;
  const figures = figuresInWords(text, WORDS[locale]);
  return locale === "da" ? darijaSounds(figures) : figures;
}

function figuresInWords(text: string, w: Words): string {
  let s = text.replace(/[٠-٩]/g, (d) => String(EASTERN.indexOf(d))).replace(/[۰-۹]/g, (d) => String(PERSIAN.indexOf(d)));
  if (!/\d/.test(s)) return text;

  // Round the clock: 24/7, 24h/24 7j/7.
  s = s.replace(/(?<!\d)24\s*h?\s*\/\s*24(?:\s*(?:و|et|,|،)?\s*7\s*j?\s*\/\s*7)?(?!\d)|(?<!\d)24\s*\/\s*7(?!\d)|(?<!\d)7\s*j\s*\/\s*7(?!\d)/gi, ` ${w.allDay} `);
  s = s.replace(/(?<!\d)4\s*[x×]\s*4(?!\d)/gi, ` ${w.fourByFour} `);
  // Phone numbers before anything else, so their pairs are not read as prices: 05 22 10 64 56, 0522106456, +212 5 22 10 64 56.
  s = s.replace(/(?<![\d+])\+212[ .\u00a0-]?(\d)((?:[ .\u00a0-]?\d{2}){4})(?!\d)/g, (_, first: string, rest: string) => ` ${phoneWords(`0${first}${rest.replace(/\D/g, "")}`, w)} `);
  s = s.replace(/(?<![\d+])0\d(?:[ .\u00a0-]?\d{2}){4}(?!\d)/g, (m) => ` ${phoneWords(m.replace(/\D/g, ""), w)} `);
  // Dates written in figures: 2026-12-05, 05/12/2026.
  const date = (d: string, m: string, y: string) => (Number(m) >= 1 && Number(m) <= 12 ? ` ${Number(d)} ${w.months[Number(m) - 1]} ${y} ` : null);
  s = s.replace(/(?<!\d)(20\d{2})-(\d{2})-(\d{2})(?!\d)/g, (all, y: string, m: string, d: string) => date(d, m, y) ?? all);
  s = s.replace(/(?<!\d)(\d{1,2})\/(\d{1,2})\/(20\d{2})(?!\d)/g, (all, d: string, m: string, y: string) => date(d, m, y) ?? all);
  // Times: 09:00, 14:30, 9h30, and 09:00-18:00.
  s = s.replace(/(?<![\d:])([01]?\d|2[0-3])[:hH]([0-5]\d)(?![\d:])(\s*[-–]\s*(?=\d))?/g, (_all, h: string, m: string, dash: string | undefined, at: number, whole: string) => {
    const rest = whole.slice(at + _all.length);
    return ` ${w.time(Number(h), Number(m), w.dayPart.test(rest))}${dash ? ` ${w.to}` : ""} `;
  });
  // Units.
  for (const [unit, word] of w.units) s = s.replace(unit, word);
  // Ranges: 30-80, 0-100.
  s = s.replace(/(\d)\s*[-–]\s*(?=\d)/g, `$1 ${w.to} `);
  // A figure glued to a name: Ti7, CCS2.
  s = s.replace(/([A-Za-z])(\d{1,2})(?![\dA-Za-z])/g, "$1 $2");
  s = s.replace(/\+(?=\d)/g, ` ${w.plus} `);
  // Figures. Digits grouped by spaces are one number (259 900) unless they follow a model name (Atto 3 339 900).
  s = s.replace(/(?<![A-Za-z] )(?<!\d)\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?!\d)|(?<!\d)\d{1,3}(?:[.,]\d{3})+(?![.,]?\d)|\d+[.,]\d+|\d+/g, (m, at: number, whole: string) => {
    return ` ${numberWords(m, w, w.short.test(whole.slice(at + m.length)))} `;
  });

  return s.replace(/\s+/g, " ").replace(/\s+([،,.؟?!:؛;…])/g, "$1").trim();
}
