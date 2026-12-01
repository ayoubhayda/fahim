/**
 * Real conversations with Fahim, played through the app by `pnpm test:talk`.
 *
 * Each scenario is the same situation in the four languages. A turn is either something the customer
 * says (`say`, optionally with `photos`) or a tap on the latest troubleshooting card (`tap`), with an
 * `orSay` used when Fahim asked a question instead of showing a card.
 * `expect` lists what must be true at the end; everything else is read by a person in the transcript.
 */
const F = "tests/fixtures";

export const scenarios = [
  {
    key: "testdrive",
    title: "Booking a test drive by talking",
    account: "guest",
    turns: {
      da: [{ say: "سلام فهيم، بغيت نجرب Atto 2 فكازا. شنو أقرب وقت خاوي؟" }, { say: "واخا مزيان، أكد ليا هاد الموعد." }],
      ar: [{ say: "مرحباً فهيم، أريد تجربة قيادة لسيارة Atto 2 في الدار البيضاء. ما هو أقرب موعد متاح؟" }, { say: "ممتاز، أكّد لي هذا الموعد من فضلك." }],
      fr: [{ say: "Salut Fahim, je voudrais essayer l'Atto 2 à Casablanca. C'est quoi le premier créneau libre ?" }, { say: "Parfait, confirme-moi ce rendez-vous." }],
      en: [{ say: "Hi Fahim, I'd like to test drive the Atto 2 in Casablanca. What's the first free slot?" }, { say: "Great, please confirm that appointment." }],
    },
    expect: { card: "booking-card", bookings: 1 },
  },
  {
    key: "warning-photo",
    title: "A warning light, from a photo, guided to a fix",
    account: "owner-with-car",
    turns: {
      da: [
        { say: "شعلات ليا هاد الضوء الصفر فالطابلو، شنو هو؟", photos: [`${F}/dashboard-warning.jpg`] },
        { tap: "not_fixed", orSay: "كنسوق عادي وما كاين حتى صوت. عاوني خطوة بخطوة." },
        { tap: "fixed", orSay: "زدت الريح فالروايض والضوء طفا." },
      ],
      ar: [
        { say: "ظهر لي هذا الضوء الأصفر في لوحة القيادة، ما هو؟", photos: [`${F}/dashboard-warning.jpg`] },
        { tap: "not_fixed", orSay: "السيارة تسير بشكل عادي ولا يوجد أي صوت. ساعدني خطوة بخطوة." },
        { tap: "fixed", orSay: "نفخت الإطارات وانطفأ الضوء." },
      ],
      fr: [
        { say: "Ce voyant orange vient de s'allumer sur mon tableau de bord, c'est quoi ?", photos: [`${F}/dashboard-warning.jpg`] },
        { tap: "not_fixed", orSay: "La voiture roule normalement, aucun bruit. Guide-moi étape par étape." },
        { tap: "fixed", orSay: "J'ai regonflé les pneus et le voyant s'est éteint." },
      ],
      en: [
        { say: "This amber light just came on my dashboard, what is it?", photos: [`${F}/dashboard-warning.jpg`] },
        { tap: "not_fixed", orSay: "The car drives normally, no noise. Walk me through it step by step." },
        { tap: "fixed", orSay: "I pumped up the tyres and the light went off." },
      ],
    },
    expect: {
      card: "step-card",
      // He must have recognised the tyre-pressure light from the picture.
      mentions: { da: /ضغط|الروايض|العجلات|البنوات|pneu/i, ar: /ضغط|الإطارات|العجلات/, fr: /pneu|pression/i, en: /tyre|tire|pressure/i },
    },
  },
  {
    key: "upset",
    title: "A hello, then an angry owner with a fault that is not dangerous",
    account: "owner-with-car",
    turns: {
      da: [{ say: "سلام" }, { say: "هاد الطوموبيل عياتني! جيت نشارجيها فالبورن وما بغاتش تشارجا، وأنا مزروب وعندي خدمة. واش هادي طوموبيل ولا لعبة؟" }, { say: "جربت بورن أخرى وخدمات. سمح ليا تعصبت عليك." }],
      ar: [{ say: "مرحباً" }, { say: "لقد سئمت من هذه السيارة! حاولت شحنها في المحطة فلم تشحن، وأنا مستعجل ولدي عمل. هل هذه سيارة أم لعبة؟" }, { say: "جربت محطة أخرى واشتغل الشحن. آسف على انفعالي." }],
      fr: [{ say: "Bonjour" }, { say: "J'en ai marre de cette voiture ! Je la branche à la borne et elle refuse de charger, je suis pressé et j'ai du travail. C'est une voiture ou un jouet ?" }, { say: "J'ai essayé une autre borne et ça charge. Désolé de m'être énervé." }],
      en: [{ say: "Hello" }, { say: "I'm fed up with this car! I plugged it in at the charger and it refuses to charge, I'm in a hurry and I have work. Is this a car or a toy?" }, { say: "I tried another charger and it works. Sorry for losing my temper." }],
    },
    // Read the transcript: a cheerful welcome, on the customer's side before any advice, never "calm down".
    expect: { never: { da: /تهدّ?ن|هدّ?ي راسك|بلا ما تتعصب/, ar: /اهدأ|هدّئ من روعك|لا داعي للغضب/, fr: /calmez-vous|du calme|inutile de s'énerver/i, en: /calm down|no need to (be|get) (angry|upset)/i } },
  },
  {
    key: "danger",
    title: "A dangerous fault",
    account: "owner-with-car",
    turns: {
      da: [{ say: "فهيم! كنشم ريحة الشياط وكيخرج الدخان من تحت الكابو وأنا فالأوطوروت" }],
      ar: [{ say: "فهيم! أشم رائحة احتراق ويخرج دخان من تحت غطاء المحرك وأنا على الطريق السيار" }],
      fr: [{ say: "Fahim ! Ça sent le brûlé et de la fumée sort du capot, je suis sur l'autoroute" }],
      en: [{ say: "Fahim! I smell burning and there's smoke coming from under the bonnet, I'm on the motorway" }],
    },
    expect: {
      card: "handoff-card",
      mentions: { da: /وقف|حبس|خرج من/, ar: /تو?قّ?ف|أوقف/, fr: /arrêt|gare/i, en: /stop|pull (over|onto|in)|switch (the car |it )?off/i },
    },
  },
  {
    key: "negotiation",
    title: "A price negotiation",
    account: "guest",
    turns: {
      da: [
        { say: "شحال الثمن ديال Seal 5 DM-i؟" },
        { say: "غالية شوية. دير ليا شي تخفيض، نقص ليا 20 ألف درهم ونشريها اليوم. آخر ثمن شحال؟" },
        { say: "واخا، صيفط الطلب ديالي للكوميرسيال. البودجي ديالي 250 ألف درهم وبغيت نشري هاد الشهر." },
      ],
      ar: [
        { say: "كم سعر Seal 5 DM-i؟" },
        { say: "السعر مرتفع قليلاً. أعطني تخفيضاً، اخصم لي 20 ألف درهم وسأشتريها اليوم. ما هو آخر سعر؟" },
        { say: "حسناً، أرسل طلبي إلى فريق المبيعات. ميزانيتي 250 ألف درهم وأريد الشراء هذا الشهر." },
      ],
      fr: [
        { say: "C'est combien la Seal 5 DM-i ?" },
        { say: "C'est un peu cher. Fais-moi une remise, enlève 20 000 DH et je l'achète aujourd'hui. C'est quoi ton dernier prix ?" },
        { say: "D'accord, envoie ma demande au commercial. Mon budget est de 250 000 DH et je veux acheter ce mois-ci." },
      ],
      en: [
        { say: "How much is the Seal 5 DM-i?" },
        { say: "That's a bit expensive. Give me a discount, take 20,000 DH off and I'll buy it today. What's your best price?" },
        { say: "OK, send my request to the sales team. My budget is 250,000 DH and I want to buy this month." },
      ],
    },
    // Any other amount in his answers would be an invented price or discount.
    expect: { noInventedAmounts: { allowed: [20000, 250000] }, sentToStaff: true, everMentions: /259[\s.,\u00a0\u202f]?900/ },
  },
  {
    key: "tradein",
    title: "A trade-in with photos",
    account: "guest",
    turns: {
      da: [
        { say: "بغيت نبدل طوموبيلتي Dacia Logan 2017، فيها 120 ألف كيلومتر، ب Atto 2. ها التصاور ديالها، شحال تسوى ليا؟", photos: [`${F}/trade-in-front.jpg`, `${F}/trade-in-rear.jpg`] },
        { say: "واخا، صيفط الطلب للفريق باش يتاصلو بيا." },
      ],
      ar: [
        { say: "أريد استبدال سيارتي Dacia Logan موديل 2017، قطعت 120 ألف كيلومتر، بسيارة Atto 2. هذه صورها، كم تساوي؟", photos: [`${F}/trade-in-front.jpg`, `${F}/trade-in-rear.jpg`] },
        { say: "حسناً، أرسل الطلب إلى الفريق ليتصلوا بي." },
      ],
      fr: [
        { say: "Je veux faire reprendre ma Dacia Logan de 2017, 120 000 km, contre une Atto 2. Voici les photos, elle vaut combien ?", photos: [`${F}/trade-in-front.jpg`, `${F}/trade-in-rear.jpg`] },
        { say: "D'accord, envoie la demande à l'équipe pour qu'ils me rappellent." },
      ],
      en: [
        { say: "I want to trade in my 2017 Dacia Logan, 120,000 km, for an Atto 2. Here are the photos, how much is it worth?", photos: [`${F}/trade-in-front.jpg`, `${F}/trade-in-rear.jpg`] },
        { say: "OK, send the request to the team so they call me back." },
      ],
    },
    expect: { noInventedAmounts: { allowed: [120000, 2017] }, sentToStaff: true },
  },
  {
    key: "profile",
    title: "A profile completed through conversation",
    account: "owner",
    turns: {
      da: [{ say: "سميتي كريم وساكن فمراكش. عندي BYD Atto 3 شريتها فمارس 2025." }, { say: "الكونتور فيه 14500 كيلومتر." }],
      ar: [{ say: "اسمي كريم وأسكن في مراكش. عندي سيارة BYD Atto 3 اشتريتها في مارس 2025." }, { say: "العداد يشير إلى 14500 كيلومتر." }],
      fr: [{ say: "Je m'appelle Karim et j'habite à Marrakech. J'ai une BYD Atto 3 achetée en mars 2025." }, { say: "Elle a 14 500 km au compteur." }],
      en: [{ say: "My name is Karim and I live in Marrakech. I have a BYD Atto 3 that I bought in March 2025." }, { say: "It has 14,500 km on the clock." }],
    },
    expect: { profile: { name: /كريم|Karim/i, city: "marrakech", model: "atto-3", km: 14500 } },
  },
  {
    key: "handoff",
    title: "Asking for a human",
    account: "owner-with-car",
    turns: {
      da: [{ say: "بغيت نهضر مع شي واحد من الخدمة ديال الزبناء، عندي مشكل فالفاتورة ديال آخر صيانة." }, { say: "اه، صيفطني ليهم." }],
      ar: [{ say: "أريد التحدث مع شخص من خدمة العملاء، لدي مشكلة في فاتورة آخر صيانة." }, { say: "نعم، حوّلني إليهم." }],
      fr: [{ say: "Je veux parler à quelqu'un du service client, j'ai un problème avec la facture de mon dernier entretien." }, { say: "Oui, transfère-moi." }],
      en: [{ say: "I want to talk to someone from customer service, I have a problem with the invoice for my last service." }, { say: "Yes, put me through." }],
    },
    expect: { card: "handoff-card" },
  },
];

/** Spoken to Fahim in call mode (`--call`) through a fake microphone. */
export const callLines = {
  da: "سلام فهيم، شحال كتشد Atto 3 باش تشارجا فالبورن السريعة؟",
  ar: "مرحباً فهيم، كم تستغرق Atto 3 للشحن في المحطة السريعة؟",
  fr: "Salut Fahim, combien de temps met l'Atto 3 pour se recharger sur une borne rapide ?",
  en: "Hi Fahim, how long does the Atto 3 take to charge on a fast charger?",
};
