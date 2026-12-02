import { describe, expect, it } from "vitest";
import { spokenText } from "@/lib/voice/spoken";

/** Arabic vowel marks, removed so the expectations below stay readable. */
const plain = (s: string) => s.replace(/[ً-ْ]/g, "");
const said = (text: string, locale: "ar" | "da") => plain(spokenText(text, locale));

describe("what the voice reads", () => {
  it("leaves French and English alone", () => {
    expect(spokenText("From 259 900 DH, at 10:00.", "en")).toBe("From 259 900 DH, at 10:00.");
    expect(spokenText("À partir de 259 900 DH, à 10:00.", "fr")).toBe("À partir de 259 900 DH, à 10:00.");
  });

  it("leaves a reply without figures exactly as it is", () => {
    expect(spokenText("واش نحجز ليك رونديفو نهار الخميس؟", "da")).toBe("واش نحجز ليك رونديفو نهار الخميس؟");
    expect(spokenText("أهلا وسهلا بك!\nكيف أساعدك؟ يمكنك أن تقول لي.", "ar")).toBe("أهلا وسهلا بك!\nكيف أساعدك؟ يمكنك أن تقول لي.");
  });

  it("says a price in Darija the way Moroccans count", () => {
    expect(said("كتبدا من 259 900 درهم.", "da")).toBe("كتبدا من ميتين وتسعود وخمسين ألف وتسعمية درهم.");
    expect(said("339,900", "da")).toBe("تلتمية وتسعود وتلاتين ألف وتسعمية");
    expect(said("100 000، 200 000، 11 000، 2 000، 3 500", "da")).toBe("مية ألف، ميتين ألف، حداشر ألف، ألفين، تلت آلاف وخمسمية");
    expect(said("21 و 22 و 99 و 101", "da")).toBe("واحد وعشرين و تنين وعشرين و تسعود وتسعين و مية وواحد");
    expect(said("1 250 000", "da")).toBe("مليون وميتين وخمسين ألف");
  });

  it("says a price in Arabic", () => {
    expect(said("يبدأ من 339 900 درهم.", "ar")).toBe("يبدأ من ثلاثمئة وتسعة وثلاثين ألف وتسعمئة درهم.");
    expect(said("659 900 DH", "ar")).toBe("ستمئة وتسعة وخمسين ألف وتسعمئة درهم");
    expect(said("200 000 و 3 000 و 11 000 و 2025", "ar")).toBe("مئتي ألف و ثلاثة آلاف و أحد عشر ألف و ألفين وخمسة وعشرين");
  });

  it("says the time as a time, not as two numbers", () => {
    expect(said("مع 10:00.", "da")).toBe("مع العشرة ديال الصباح.");
    expect(said("14:30 ولا 16:15؟", "da")).toBe("الجوج ونص ديال العشية ولا الربعة وربع ديال العشية؟");
    expect(said("على الساعة 09:00", "ar")).toBe("على الساعة التاسعة صباحا");
    expect(said("14:30", "ar")).toBe("الثانية والنصف بعد الزوال");
    expect(said("من 09:00-18:00", "ar")).toBe("من التاسعة صباحا إلى السادسة مساء");
  });

  it("does not repeat the part of the day the reply already gives", () => {
    expect(said("مع 10:00 ديال الصباح", "da")).toBe("مع العشرة ديال الصباح");
    expect(said("على الساعة 10:00 صباحا", "ar")).toBe("على الساعة العاشرة صباحا");
  });

  it("says a phone number two digits at a time", () => {
    expect(said("عيط على 05 22 10 64 56", "da")).toBe("عيط على زيرو خمسة، تنين وعشرين، عشرة، ربعة وستين، ستة وخمسين");
    // Arabic: no commas and no vowel marks, the form the voice reads without stumbling.
    expect(spokenText("0801010010", "ar")).toBe("صفر ثمانية صفر واحد صفر واحد صفر صفر عشرة");
    expect(spokenText("+212 5 22 10 64 56", "ar")).toBe("صفر خمسة اثنين وعشرين عشرة أربعة وستين ستة وخمسين");
  });

  it("reads decimals, percentages, ranges and units", () => {
    expect(said("الباطري 60.5 kWh و 88 kW", "da")).toBe("الباطري ستين فاصلة خمسة كيلوواط ساعة و تمنية وتمانين كيلوواط");
    expect(said("من 30-80% في 28 دقيقة", "ar")).toBe("من ثلاثين إلى ثمانين بالمئة في ثماني وعشرين دقيقة");
    expect(said("18 600 km، و 150 000 كلم.", "ar")).toBe("ثمانية عشر ألف وستمئة كيلومتر، و مئة وخمسين ألف كيلومتر.");
    expect(said("0-100 ف 7.3 s", "da")).toBe("زيرو حتى ل مية ف سبعة فاصلة تلاتة ثانية");
  });

  it("counts minutes and years the way each language does", () => {
    expect(said("5 دقائق أو 15 دقيقة، و 8 سنوات", "ar")).toBe("خمس دقائق أو خمس عشرة دقيقة، و ثماني سنوات");
    expect(said("6 سنين و 8 دراهم", "da")).toBe("ست سنين و تمنية دراهم");
  });

  it("keeps a model name apart from the price that follows it", () => {
    expect(said("Atto 3 339 900 درهم", "da")).toBe("Atto تلاتة تلتمية وتسعود وتلاتين ألف وتسعمية درهم");
    expect(said("Seal 5 DM-i و Ti7", "ar")).toBe("Seal خمسة DM-i و Ti سبعة");
  });

  it("reads dates written in figures and round-the-clock service", () => {
    expect(said("نهار 2026-12-04", "da")).toBe("نهار ربعة دجنبر ألفين وستة وعشرين");
    expect(said("يوم 04/12/2026", "ar")).toBe("يوم أربعة دجنبر ألفين وستة وعشرين");
    expect(said("المساعدة 24/7", "ar")).toBe("المساعدة على مدار الساعة طيلة أيام الأسبوع");
  });

  it("accepts Arabic-Indic digits", () => {
    expect(said("٢٥ درهم", "ar")).toBe("خمسة وعشرين درهم");
  });

  it("leaves no digit behind", () => {
    for (const locale of ["ar", "da"] as const) {
      const out = spokenText("Atto 3 ب 339 900 درهم، 10:00، 05 22 10 64 56، 60.48 kWh، 30-80%، 2026-12-04، Ti7، 1 250 000، 7,3 s، ٤٥", locale);
      expect(out).not.toMatch(/[\d٠-٩]/);
    }
  });
});

describe("Darija words the voice would say with another accent", () => {
  it("keeps the qaf of everyday words by giving them their vowel marks", () => {
    expect(spokenText("كتقدر تجي، وما نقدرش.", "da")).toBe("كَتْقْدَر تجي، وما نْقْدَرْش.");
    expect(spokenText("كنقدرو نعاونوك وتقدري تعيطي.", "da")).toBe("كَنْقَدْرو نعاونوك وتْقَدْري تعيطي.");
    expect(spokenText("واقف فالطريق؟ ما تقلقش.", "da")).toBe("وَاقِف فالطّْرِيقْ؟ ما تْقَلَّقْش.");
    expect(spokenText("عندك الحق، وقف دابا.", "da")).toBe("عندك الحَقّ، وْقَف دابا.");
    expect(spokenText("الوقت تقريبا 20 دقيقة، وباقي 5 دقايق.", "da")).toBe("الوَقْت تَقْرِيبا عشرين دْقِيقة، وبَاقِي خمس دقَايق.");
    expect(spokenText("شنو لقيتي فالتطبيق؟", "da")).toBe("شنو لقِيتي فالتَّطْبِيقْ؟");
  });

  it("says \"to say\" and \"to drive\" with a g, as in Morocco", () => {
    expect(spokenText("قول ليا، وغادي نقول ليهم.", "da")).toBe("گول ليا، وغادي نْگول ليهم.");
    expect(spokenText("قال ليا بلي كتسوق مزيان.", "da")).toBe("گال ليا بلي كَتْسوگ مزيان.");
  });

  it("marks the two words read as if they were classical Arabic", () => {
    expect(spokenText("إلا بغيتي، مزيان بزاف.", "da")).toBe("إلا بغِيتي، مزيان بَزّاف.");
  });

  it("touches nothing else, and nothing at all in Arabic", () => {
    expect(spokenText("السوق قريب والقهوة فوق، قبل العشية.", "da")).toBe("السوق قريب والقهوة فوق، قبل العشية.");
    expect(spokenText("يمكنك أن تقدر الوقت، قال المستشار.", "ar")).toBe("يمكنك أن تقدر الوقت، قال المستشار.");
    expect(spokenText("كَتْقْدَر", "da")).toBe("كَتْقْدَر");
  });
});
