# Sources for the real-world data

Everything in this file was researched and checked on the web on **2026-12-01**. Only people, bookings, conversations and leads in the seed are fictional.

The data itself lives in `data/models.json`, `data/showrooms.json`, `data/chargers.json` and `data/reference.json`; every row keeps its own `sourceUrl` and `verifiedAt`, and the seed copies them into the database. To refresh the data, edit those files and run `pnpm seed`.

## BYD models sold in Morocco

Prices are the public "à partir de" list prices in dirhams published by BYD Maroc (Auto Nejma), before registration fees. Fahim is not allowed to quote any other figure.

| Model | Type | From (DH) | Versions | Specifications from | Source |
| --- | --- | ---: | --- | --- | --- |
| Seagull | EV | 199 900 | Confort 199 900 | BYD Maroc | https://byd-maroc.com/seagull |
| Atto 2 DM-i | DM-i | 259 900 | Confort 259 900 · Design 289 900 | BYD Maroc | https://byd-maroc.com/byd-atto-2-dm-i |
| Seal 5 DM-i | DM-i | 259 900 | Confort 259 900 · Design 279 900 | BYD Maroc | https://byd-maroc.com/byd-seal-5-dm-i |
| Sealion 5 DM-i | DM-i | 299 900 | Confort 299 900 · Design 324 900 | BYD Maroc | https://byd-maroc.com/byd-sealion-5-dm-i |
| Atto 3 | EV | 339 900 | Comfort 339 900 · Design 369 900 | BYD Maroc page + Wandaloo | https://byd-maroc.com/atto3 |
| Atto 3 EVO | EV | 355 900 | Confort (RWD) 355 900 · Design (AWD) 389 900 | BYD Maroc | https://byd-maroc.com/byd-atto-3-evo |
| Seal U DM-i | DM-i | 359 900 | Comfort FWD 359 900 · Design AWD 409 900 | BYD Maroc | https://byd-maroc.com/seal-u-dm-i |
| Ti7 | DM-p | 459 900 | Design 459 900 · Premium 509 900 | BYD Maroc | https://byd-maroc.com/byd-ti7 |
| Seal | EV | 469 900 | Design (RWD) 469 900 · Sport (AWD) 529 900 | BYD Maroc | https://byd-maroc.com/seal |
| Sealion 7 | EV | 489 900 | Design RWD 489 900 · Sport AWD 549 900 | BYD Maroc | https://byd-maroc.com/sealion-7 |
| Han | EV | 659 900 | Executive (AWD) 659 900 | BYD Maroc | https://byd-maroc.com/han |

Notes on individual specifications (a figure that could not be confirmed is left empty rather than guessed):

- **Seagull:** All from official PDF except: power_hp 75 and drive FWD from Wandaloo ('Électrique avant', 2 roues motrices). The official web page headline shows 445 km labelled 'Cycle WLTP urbain'; Le Matin (2025-03-18) describes 445 km as CLTC. Wandaloo lists 5 seats and 0-100 in 4.9 s; both look unreliable and were left null. Press quotes battery as 38.88 kWh.
- **Atto 2 DM-i:** Top-level specs are the entry Confort; the headline figures used in marketing (212 ch, 7.5 s, 1,000 km) belong to the Design trim. From the official PDF except power_hp, drive and seats (Wandaloo). Charge port is Type 2 (AC only). Wandaloo's summary text says 164 ch for the Confort while its table says 166 ch (122 kW = 166 ch).
- **Seal 5 DM-i:** From the official PDF/brochure except power_hp, drive, seats and length/height/wheelbase (Wandaloo, in cm, rounded to 10 mm). Width left null: Wandaloo gives 206 cm, which appears to include mirrors. 0-100 km/h conflict inside official material: page headline, PDF cover, Wandaloo and press say 7.5 s; the PDF table says 7.8 s. Charge port is Type 2 (AC only); no DC figure is published. The official page labels the 1,050 km figure 'Cycle WLTP urbain' while the PDF labels it 'Autonomie mixte'.
- **Sealion 5 DM-i:** Top-level specs are the entry Confort; the 1,016 km figure in the brief belongs to the Design trim (18.3 kWh). From the official PDF except power_hp, drive and seats (Wandaloo). The column-to-trim mapping for CO2 and 0-100 follows the PDF's column order (Confort first). Charge port is Type 2 (AC only). Wandaloo shows 7.7 s and 48 g/km for both trims, so the 8.1 s Design figure rests on the official PDF alone.
- **Atto 3:** The official spec PDF is image-only (no extractable text). From the official web page: 204 CV, 310 Nm, 0-100 in 7.3 s, 420 km WLTP combined, 15.6 kWh/100 km, DC 88 kW, 30-80% in 29 min, optional 11 kW wallbox (AC figure is the wallbox rating as worded on the page). From Wandaloo: battery 60.5 kWh, 150 kW, top speed 160 km/h, seats 5, boot 440 l, dimensions (given in cm, so mm values are rounded to 10 mm), drive (listed as 2-wheel drive, motor 'Avant').
- **Atto 3 EVO:** Top-level specs are the entry Confort RWD; see trims for Design AWD. All from the official PDF except seats (Wandaloo). The official page headline mixes trims (3.9 s is the AWD, 510/710 km is the RWD). DC 220 kW with 10-80% in 35 min is reproduced exactly as published.
- **Seal U DM-i:** Top-level specs are the entry Comfort FWD. The model is labelled 'SEAL U PHEV' in the official menu while its URL and page title say 'SEAL U DM-i'. From the official PDF except power_hp, seats and length/height/wheelbase (Wandaloo, in cm, rounded to 10 mm; the official PDF shows dimensions only as an image). Width left null: Wandaloo gives 208 cm, which appears to include mirrors. The official page headline mixes trims (5.9 s is the AWD; 1,080 km and 0.9 l/100 km are the FWD). Wandaloo lists 422 Nm for the Design; the official PDF says 550 Nm.
- **Ti7:** This model is a DM-p (performance plug-in hybrid, AWD), not a DM-i; BYD Maroc's PDF is titled 'BYD Ti 7 DM-p'. Everything is from the official PDF. Conflicts: power is 483 ch on the PDF cover and in press but 480 ch on the official web page, and 'Puissance maxi 300 kW' in the PDF table (300 kW is about 408 ch, so the 483 ch headline and the 300 kW line are not the same measure); fuel consumption is 7.6 l/100 km in the official PDF but 6.6 in Wandaloo and L'Observateur; AC charging is 6.6 kW in the official PDF but 7.6 kW in L'Observateur. System torque is garbled in the PDF text and left null. Wandaloo lists height 182 cm against the official 1,865 mm.
- **Seal:** Top-level specs are the entry Design RWD. From the official PDF except: power_hp (Wandaloo) and height 1460 mm (Wandaloo, given as 146 cm). Wandaloo lists 4 seats, which looks wrong; left null. Wandaloo lists boot 453 l (= 400 + 53 frunk).
- **Sealion 7:** Top-level specs are the entry Design RWD. From the official PDF except power_hp and seats (Wandaloo). Wandaloo lists boot 578 l (= 520 + 58 frunk). Press (L'Observateur) quoted 'up to 550 km WLTP', which does not match the official PDF (482 / 456 km).
- **Han:** From the official PDF except power_hp, seats and all four dimensions (Wandaloo, given in cm, so mm values are rounded to 10 mm; the official PDF shows dimensions only as an image). The official PDF contradicts itself on DC charging: the cover says '30%-80% en 34 minutes', the table says 26 min. Wandaloo lists battery 86.4 kWh and range 400 km, which conflict with the official PDF (85.4 kWh, 521 km).

Not listed, on purpose: BYD Tang (byd-maroc.com/tang returns 404 (still present in the site's outdated sitemap.xml) and the model is gone from the officia…); BYD T3 (Launched in July 2023 at 369,000 DH (Le Matin). byd-maroc.com/t3 returns 404 and it is absent from the menu. Out of scop…). DENZA models are sold by Auto Nejma under a separate brand and are outside this app.

## Auto Nejma's BYD showrooms

| Showroom | Address | Services | Position | Confidence | Source |
| --- | --- | --- | --- | --- | --- |
| {'ar': 'BYD الدار البيضاء باحماد', 'fr': 'BYD Casablanca Ba Hmad', 'en': 'BYD Casablanca Ba Hmad'} | {'ar': '57، شارع باحماد، الدار البيضاء', 'fr': '57, Bd Bahmad, Casablanca', 'en': '57, Bd Bahmad, Casablanca'} | service, visit, test | 33.5974, -7.5835 | high (street number 57 vs 55 unresolved) | https://byd-maroc.com/reseau |
| {'ar': 'BYD الدار البيضاء الكورنيش', 'fr': 'BYD Casablanca Corniche', 'en': 'BYD Casablanca Corniche'} | {'ar': 'شارع الكورنيش، الدار البيضاء', 'fr': 'Boulevard de la Corniche, Casablanca', 'en': 'Boulevard de la Corniche, Casablanca'} | visit, test | 33.6003, -7.6616 | high | https://byd-maroc.com/reseau |
| {'ar': 'BYD بوسكورة', 'fr': 'BYD Bouskoura', 'en': 'BYD Bouskoura'} | {'ar': 'بوسكورة، الدار البيضاء', 'fr': 'Bouskoura, Casablanca', 'en': 'Bouskoura, Casablanca'} | visit, test | 33.4998, -7.6088 | high for location / low for a postal address (none published) | https://byd-maroc.com/reseau |
| {'ar': 'BYD الرباط', 'fr': 'BYD Rabat', 'en': 'BYD Rabat'} | {'ar': 'شارع الحسن الثاني، تجزئة فيتا رقم 40، الرباط', 'fr': 'Avenue Hassan II, Lot Vita N°40, Rabat', 'en': 'Avenue Hassan II, Lot Vita N°40, Rabat'} | service, visit, test | 33.9946, -6.8631 | high for pin / medium for street number | https://byd-maroc.com/reseau |
| {'ar': 'BYD فاس', 'fr': 'BYD Fès', 'en': 'BYD Fès'} | {'ar': 'المركز التجاري برج فاس، الطابق الأرضي، أكدال، فاس', 'fr': "Centre commercial Borj Fès, rez-de-chaussée, local N R8, arrondissement d'Agdal, Fès", 'en': "Centre commercial Borj Fès, rez-de-chaussée, local N R8, arrondissement d'Agdal, Fès"} | visit, test | 34.0459, -4.9948 (approximate) | medium (existence: official listing; address: press only; coords approx) | https://byd-maroc.com/reseau |
| {'ar': 'BYD مراكش', 'fr': 'BYD Marrakech', 'en': 'BYD Marrakech'} | {'ar': 'الكيلومتر 11، الطريق الوطنية رقم 9، طريق الدار البيضاء، مراكش', 'fr': 'Km 11, Route Nationale N°9 – Route de Casablanca, Marrakech', 'en': 'Km 11, Route Nationale N°9 – Route de Casablanca, Marrakech'} | service, visit, test | 31.7157, -7.9827 | high | https://byd-maroc.com/reseau |
| {'ar': 'BYD طنجة', 'fr': 'BYD Tanger', 'en': 'BYD Tanger'} | {'ar': 'طريق طنجة الرباط، حجر النحل، اكزناية، طنجة', 'fr': 'Route de Tanger/Rabat, Hjar Nhal, Gzenaya', 'en': 'Route de Tanger/Rabat, Hjar Nhal, Gzenaya'} | service, visit, test | 35.6849, -5.9181 | high | https://byd-maroc.com/reseau |
| {'ar': 'BYD وجدة', 'fr': 'BYD Oujda', 'en': 'BYD Oujda'} | {'ar': 'الكيلومتر 6، الطريق الوطنية رقم 2، تكنوبول وجدة', 'fr': "Km 6, Route Nationale N2, Technopole d'Oujda, Oujda 60000", 'en': "Km 6, Route Nationale N2, Technopole d'Oujda, Oujda 60000"} | service, visit, test | 34.7681, -1.9403 | high | https://byd-maroc.com/reseau |
| {'ar': 'BYD أكادير', 'fr': 'BYD Agadir', 'en': 'BYD Agadir'} | {'ar': 'منطقة الملعب الكبير، الطريق الوطنية رقم 1، أكادير', 'fr': 'Zone Grand Stade, Route N 1, Ida Outannan, Agadir', 'en': 'Zone Grand Stade, Route N 1, Ida Outannan, Agadir'} | service, visit, test | 30.4122, -9.5414 | high | https://byd-maroc.com/reseau |
| {'ar': 'أوتو نجمة ليساسفة (خدمة ما بعد البيع)', 'fr': 'Auto Nejma Lissasfa (après-vente BYD)', 'en': 'Auto Nejma Lissasfa (BYD after-sales)'} | {'ar': 'الكيلومتر 10، طريق الجديدة، الدار البيضاء', 'fr': "Km 10, Route d'El Jadida, Casablanca (CP 20230)", 'en': "Km 10, Route d'El Jadida, Casablanca (CP 20230)"} | service | 33.5247, -7.6838 | high for location / medium for BYD after-sales role | https://www.autonejma.ma/notre-reseau |

Opening hours per site are not published by BYD Maroc or Auto Nejma, so the app shows none. The phone number on every showroom is the public BYD line (see Contacts).

## Charging stations

64 stations, kept only when the operator itself publishes the location:

- **fastvolt.ma**: 58 stations — https://www.fastvolt.ma/carte
- **OpenStreetMap (ODbL) + operator list**: 4 stations — https://www.openstreetmap.org/node/11961624473
- **find.shell.com**: 2 stations — https://find.shell.com/ma/fuel/10125251-exit-casa

BYD plug standard in Morocco: AC Type 2 (IEC 62196-2), via the upper part of the CCS2 inlet; DC CCS2 (Combo 2). Official BYD Maroc (Auto Nejma) spec sheets downloaded from byd-maroc.com on 2026-12-01 all state 'Port de charge: CCS2'. Rule used in the app: Mark a station BYD-compatible if it has CCS2 (DC) or Type 2 (AC). CHAdeMO-only outlets are not usable. Tesla Superchargers in Morocco are not confirmed open to non-Tesla cars.

Because no operator covers the whole country, the map also offers a live Google Maps search for the chosen city, exactly as the prototype does.

## Warranty

- Vehicle: **6 years or 150 000 km**. Confidence: high for 6 years; 150,000 km is press-reported (consistent 2023-2026), not on the official site
- Traction battery: **8 years or 200 000 km**. Confidence: medium. At the 2023 market launch, Le Matin and wandaloo reported 8 years / 150,000 km for 'la batterie et le système de commande du moteur'. Whether 200,000 km applies retroactively or to every current model (Seagull, Atto 3, Seal, Han, Sealion 7, Seal U, Seal 5, Atto 2, Ti7) is not published.
- Roadside assistance: Offered and included for the duration of the 6-year manufacturer warranty; see contacts.roadside_assistance (https://byd-maroc.com/assistance-byd)
- Paint and corrosion: no Moroccan figure is published, so the app shows none.
  - 'garantie constructeur BYD de 6 ans' (no km stated) — https://byd-maroc.com/assistance-byd
  - 'garantie constructeur de 6 ans (ou 150.000 km) sur le véhicule' (Atto 3 Evo and Sealion 5) — https://fr.le360.ma/lifestyle/byd-muscle-son-offensive-au-maroc-avec-deux-nouveaux-suv-atto-3-evo-et-sealion-5_SLMU4O3ZEZFVLG2W2PL6TFASIQ/ (2026-06-20)
  - 'garantie véhicule de 6 ans ou 150 000 km' — https://fr.hespress.com/478501-byd-lance-les-modeles-atto-3-evo-et-sealion-5-au-maroc.html (2026-06-22)
  - 'garantie de 6 ans ou 150.000 km pour le véhicule' (2023 launch range) — https://lematin.ma/express/2023/voitures-electriques-byd-entree-marche-marocain/392146.html (2023-07-13)
  - '8 ans (ou 200.000 km) sur la batterie' — https://fr.le360.ma/lifestyle/byd-muscle-son-offensive-au-maroc-avec-deux-nouveaux-suv-atto-3-evo-et-sealion-5_SLMU4O3ZEZFVLG2W2PL6TFASIQ/ (2026-06-20)
  - 'garantie batterie de 8 ans ou 200 000 km' — https://fr.hespress.com/478501-byd-lance-les-modeles-atto-3-evo-et-sealion-5-au-maroc.html (2026-06-22)

The warranty terms shown in the app are a setting (`warranty`), so Auto Nejma can correct them without a code change.

## Service interval

- **Every 15 000 km.** 'un intervalle de révision fixé à 15.000 kilomètres' / 'un entretien tous les 15 000 km' - Auto Nejma network communication, June 2026, reported identically by several Moroccan outlets. No time-based interval (e.g. 12 months) and no per-model schedule is published in Morocco. Confidence: medium-high for 15,000 km (press relaying an Auto Nejma release; not on byd-maroc.com)
  - https://www.challenge.ma/auto-nejma-renforce-la-presence-de-byd-dans-quatre-grandes-villes-du-maroc-321207/
  - https://consonews.ma/lancements/auto-nejma-accelere-le-deploiement-du-reseau-byd-avec-quatre-nouvelles-implantations-au-maroc
  - https://www.wandaloo.com/autonews/byd/modele/le-reseau-byd-maroc-s-etend-a-casablanca-rabat-fes-et-oujda/4879.html
  - https://autoactu.ma/2026/07/21/byd-au-maroc-auto-nejma-multiplie-les-points-de-service-a-casablanca-rabat-fes-et-oujda/

## Energy prices used as calculator defaults

- Home electricity: ONEE 'Usage domestique et éclairage privé' (basse tension), TTC, per kWh, monthly tiers. No single official figure; an EV household typically sits in the upper tiers (1.17-1.60 DH/kWh). Choose and label the default as an assumption. Source: https://kherba.com/tarifs (third-party aggregator citing ONEE); same table at https://atlasrecharge.com/blog/recharger-chez-soi-maroc-cout-electricite-2026 (updated 2026-11-15, which cites kherba) (Page updated 2026-11-30, stating the grid in force in June 2026).
- Petrol: about **14.2 DH/L** on 2026-12-01 (about 14.10 (Le Matin) to about 14.20 (Médias24) average; Casablanca brand prices before the cut were Afriquia 14.59 / Shell 14.88 / TotalEnergies 15.08 (from 16 Nov), minus 0.50 on 1 Dec). Sources: https://medias24.com/2026/11/30/carburants-une-baisse-dun-dirham-sur-le-gasoil-des-ce-1er-decembre-1796975, https://lematin.ma/economie/prix-des-carburants-le-gasoil-baisse-de-1dh-et-lessence-de-50-centimes/378492, https://fr.le360.ma/economie/carburants-les-prix-repartent-a-la-baisse-des-lundi-le-gasoil-creuse-lecart-avec-lessence_SYNLY7ZWAVFEPITNTV6MWJRWI4/
- Diesel: about **15.5 DH/L** on 2026-12-01 (15.20-15.75 in Casablanca (Médias24); 'avoisiner les 15,50' (Le Matin). Before the cut: Afriquia 16.20 / Shell 16.75 / TotalEnergies 16.70 (from 16 Nov)). Sources: https://medias24.com/2026/11/30/carburants-une-baisse-dun-dirham-sur-le-gasoil-des-ce-1er-decembre-1796975, https://lematin.ma/economie/prix-des-carburants-le-gasoil-baisse-de-1dh-et-lessence-de-50-centimes/378492, https://fr.le360.ma/economie/carburants-les-prix-repartent-a-la-baisse-des-lundi-le-gasoil-creuse-lecart-avec-lessence_SYNLY7ZWAVFEPITNTV6MWJRWI4/
- Public fast charging: No Moroccan charging operator publishes a verifiable per-kWh DC tariff on a page that could be opened (fastvolt.ma is a JS app with no readable tariff). Several operators bill per minute or per session, and some chargers are free. Treat any single DH/kWh figure as an assumption.

These are only starting values in the savings calculator; the customer can change every one of them.

## Public contact details

- BYD customer line: 0801 010 010 — https://byd-maroc.com/ (header/footer, tel: links)
- WhatsApp: +212 801 010 010 — https://byd-maroc.com/ (floating WhatsApp link on every page) (Same number as the Eco BYD line; not tested.)
- Assistance BYD Maroc: 0522106456, 24h/24 et 7j/7, au Maroc comme à l'international — https://byd-maroc.com/assistance-byd
- E-mail: contact@byd-maroc.com — https://byd-maroc.com/contacez-nous
- Customer service hours: Du lundi au samedi, de 9h00 à 18h00 — https://byd-maroc.com/contacez-nous

These are the numbers published on the public websites. The brief asks for the *official departmental* numbers to be marked as not yet available: in the app they are stored as settings flagged "to be confirmed by Auto Nejma" and a notice says so on the hand-over screen. See `README.md` → *What to add later*.

## Car photos

Official BYD pictures, downloaded on 2026-12-01 and processed into `public/cars/<model>.webp` (background removed, uniform shadow, 1200 × 600 transparent canvas).

| Model | Picture taken from |
| --- | --- |
| Seagull | https://www.byd.com/material/byd-site/america-public/new-homepage/model-list/dolphin-mini-2025.webp (same car, sold as Dolphin Mini in Latin America) |
| Atto 2 DM-i | https://www.byd.com/material/byd-site/europe-public/test-drive-v2/webp-images/BYD-ATTO2-DM-i.webp |
| Seal 5 DM-i | https://www.byd.com/material/byd-site/europe-public/test-drive-v2/webp-images/seal5-dmi%20.webp |
| Sealion 5 DM-i | https://www.byd.com/material/byd-site/europe-public/test-drive-v2/webp-images/BYD-SEALION5-DM-i.webp |
| Atto 3 | https://www.byd.com/material/byd-site/europe-public/test-drive-v2/webp-images/BYD-ATTO3.webp |
| Atto 3 EVO | https://www.byd.com/material/byd-site/europe-public/test-drive-v2/webp-images/BYD-ATTO3-EVO.webp |
| Seal U DM-i | https://www.byd.com/material/byd-site/europe-public/test-drive-v2/webp-images/BYD-SEAL-U-DM-i.webp |
| Ti7 | A road photo on https://byd-maroc.com/byd-ti7 (the car was cut out of it) |
| Seal | https://www.byd.com/material/byd-site/europe-public/test-drive-v2/webp-images/BYD-SEAL.webp |
| Sealion 7 | https://www.byd.com/material/byd-site/europe-public/test-drive-v2/webp-images/BYD-SEALION-7.webp |
| Han | https://www.byd.com/material/byd-site/europe-public/test-drive-v2/webp-images/BYD-HAN.webp |

Colours and wheels are those of the pictured car, which may differ from the versions sold in Morocco. The pictures on byd-maroc.com itself are 304 px thumbnails, too small for a phone screen.

## The brand director's demo account

Only what the press published about her role and career:

- Wandaloo, "Sanaâ Zagouri prend les rênes de BYD Maroc": https://www.wandaloo.com/autonews/byd/modele/sanaa-zagouri-prend-les-renes-de-byd-maroc/4736.html (joins Auto Nejma on 1 December 2025; École Mohammadia d'Ingénieurs; Auto Hall since 2008, sales and marketing director of Ford; launch of Autocaz in April 2021 and its virtual assistant Loccazia; network expansion, Denza and Fangchengbao).
- Challenge, "Sanaâ Zagouri – Directrice de la marque BYD Maroc" (23 March 2026): https://www.challenge.ma/sanaa-zagouri-directrice-de-la-marque-byd-maroc-318189/ (title; spare parts manager, head of after-sales, then Ford; mission: strengthen the network and accelerate sales).

## What could not be verified

- TTC label: byd-maroc.com never prints 'TTC'. Prices are 'Prix conseillé', 'hors frais d'immatriculation'. Treat as public TTC list prices by convention only.
- Trim prices for Sealion 7 Sport AWD (549,900) and Seal 5 DM-i Design (279,900) are NOT on the official site (no configurator data for these two models); they come from Wandaloo plus press.
- Atto 3 'Active' at 409,000 DH appears only in official configurator data; Wandaloo lists only Confort and Design. Whether Active is really orderable is unconfirmed.
- moteur.ma prices differ from the official site on every model (Seagull 195,100; Sealion 5 295,200; Atto 2 and Seal 5 261,200; Atto 3 419,000; Atto 3 EVO 357,300; Seal U 361,300; Ti7 461,500; Seal 471,300; Sealion 7 491,500; Han 661,500). The page does not explain its basis. Official prices were preferred. moteur.ma figures were read through an automated page summary, not raw HTML.
- Seats: no official Moroccan document states the seat count except for the Ti7 (5). Seat counts for other models come from Wandaloo. Seagull and Seal seats are null because Wandaloo's values (5 and 4) look wrong.
- Seagull 0-100 km/h: not published officially; Wandaloo's 4.9 s is implausible and was dropped.
- Seagull 445 km: labelled 'WLTP urbain' by BYD Maroc but described as CLTC by Le Matin.
- Width for Seal 5 DM-i and Seal U DM-i: null. Wandaloo's 206 cm and 208 cm appear to include mirrors; the official PDFs show dimensions only as images.
- Dimensions for Han, Atto 3, Seal U DM-i, Seal 5 DM-i and Seal height come from Wandaloo in whole centimetres, so the mm values are approximations to the nearest 10 mm.
- Atto 3 (original): official spec PDF is image-only, so battery capacity (60.5 kWh), top speed, boot and dimensions rest on Wandaloo. AC charging is quoted only as an optional 11 kW wallbox.
- Han DC charging time: official PDF says both 34 min (cover) and 26 min (table) for 30-80%.
- Seal 5 DM-i 0-100 km/h: 7.5 s (official page, PDF cover, press) vs 7.8 s (official PDF table).
- Ti7: 483 ch vs 480 ch vs '300 kW'; fuel consumption 7.6 vs 6.6 l/100 km; AC 6.6 vs 7.6 kW; system torque unreadable. Ti7 is DM-p, not DM-i.
- Sealion 5 DM-i: the 8.1 s (Design) 0-100 figure and the Confort/Design CO2 split rely on column order in the official PDF text extraction.
- DC fast charging for Seal 5 DM-i, Atto 2 DM-i and Sealion 5 DM-i: none published (Type 2 AC port only).
- Exact launch days: only months are confirmed for most models. Atto 3 EVO / Sealion 5 event on 2026-06-19 comes from a search snippet, not an opened page. Seagull launch coverage on snrtnews.com and Seal launch coverage on telquel.ma returned HTTP 403 and were not read.
- Dolphin: never found on sale in Morocco despite a December 2023 announcement. The brief's hint that Dolphin is in the range could not be confirmed and appears wrong.
- Tang: removal inferred from the official site and Wandaloo; no announcement found, and dealer stock may remain.
- Upcoming BYD-brand models for Morocco: none found in any source opened (searches for Sealion 8, Shark, Dolphin Surf, Atto 2 EV, Seal 6 returned nothing for Morocco).
- Warranty (6 years / 150,000 km vehicle; battery 8 years / 150,000 km, or 200,000 km on Atto 3 EVO, Sealion 5 and Ti7) is from Wandaloo only; official PDFs show '200.000 KM' as an image caption without readable context. Not included in model entries.
- DENZA D9 current price: only from a July 2026 press article; absent from Wandaloo's Denza list. DENZA specs were not checked against an official spec sheet.
- kifal.ma, largus.ma, autoplus.ma, medias24, le360 and challenge.ma were not opened; official site plus Wandaloo, moteur.ma and Le Matin already agreed on prices.
- Per-site opening hours for every BYD site (none published on byd-maroc.com or autonejma.ma; Google Maps listing data could not be read).
- Site-specific direct phone numbers: official pages publish only the national lines 0801 010 010 (BYD) and 0801 020 020 (Auto Nejma). Tanger 0661993429 appears only on wandaloo.com (third party).
- Fès: official street address, coordinates of the unit, phone, after-sales capability, and confirmation that it actually opened on/after 18 June 2026 (official site lists 'BYD Fès' with no address; address 'Borj Fès, RDC, local N R8, Agdal' is press-only; coordinates are mall-level approx).
- Casablanca Ba Hmad street number: 57 (byd-maroc.com, press) vs 55 (autonejma.ma).
- Rabat street number/lot of the BYD building (byd-maroc.com reuses 'Lot Vita N°40', which autonejma.ma assigns to the Mercedes site ~650 m away); status of the Rabat body shop.
- Bouskoura postal address (only a Plus Code F9XR+WF is published).
- Établissements Hakam (Rabat partner workshop): address, coordinates, phone, whether operational for BYD.
- EV chargers at each site other than Agadir (and Agadir's figure dates from July 2025); charger power/connector types everywhere.
- The '9 cities' claim: official data shows 9 showrooms in 7 cities.
- Year in which Assistance BYD Maroc started ('Depuis le 1er février' - year not stated); whether it applies to vehicles delivered before that date.
- WhatsApp number was taken from the wa.me link on byd-maroc.com; not tested for responsiveness.
- Official warranty booklet for Morocco: km limit of the vehicle warranty (150,000 km is press-only), battery km limit per model (200,000 km reported for June 2026 launches vs 150,000 km in 2023), battery SOH threshold, drive-unit term in 2026, paint and anti-corrosion terms, model-by-model differences (Seagull vs Atto 3 vs Sealion etc.).
- Time-based service interval (months) and per-model maintenance schedules; no BYD owner's manual for Morocco was found. The 15,000 km interval comes from press relaying Auto Nejma, not from byd-maroc.com.
- Official ONEE / SRM residential tariff grid (official pages unreachable); VAT rate embedded in the TTC prices (18 % vs 20 %).
- Any official per-kWh DC fast-charging tariff from a Moroccan operator (TotalEnergies, Afriquia, Vivo/Shell, FastVolt, Kilowatt, iSmart). A '4-6 MAD/kWh, ~5 MAD/kWh on TotalEnergies/ADM' figure from maroctl.com appeared only in search snippets and was not opened.
- Exact pump prices by brand on 1 December 2026 (only indicative Casablanca ranges were published on 30 Nov; an 'Afriquia 15.20 diesel / 14.09 petrol' figure is arithmetic from le360's 16 Nov prices, not a quoted price).
- Pages that returned HTTP 403 and were not read: telquel.ma (2025-08-29 BYD range article), medias24.com (2026-07-01 Atto 3 Evo article), leseco.ma (network expansion article).
- YouTube / TikTok / X accounts: none linked from the official site.

## Full list of pages consulted

### Models and prices

- https://byd-maroc.com/ — BYD Maroc (official site, owned by Auto Nejma). Current 11-model line-up and 'À partir de' prices in the navigation menu; site ownership statement.
- https://byd-maroc.com/configcar/seagull — BYD Maroc configurator (one page per model: han, seal, atto3, seagull, byd-atto-3-evo, seal-u-dm-i, byd-atto-2-dm-i, byd-sealion-5-dm-i, byd-ti7). Per-trim prices in MAD embedded as JSON; 'Tarif hors frais d'immatriculation'. No data for sealion-7 and byd-seal-5-dm-i.
- https://byd-maroc.com/uploads/pages/fichiers/451502e04e9651dc92d823637964a36c586b83dd.pdf — BYD Seagull specifications PDF (BYD Maroc). Seagull specs.
- https://byd-maroc.com/uploads/pages/fichiers/c34d5deafc9ec818346f570e697eac0f0d7038c6.pdf — BYD Han specifications PDF (BYD Maroc). Han specs.
- https://byd-maroc.com/uploads/pages/fichiers/ed4b4e01939030c8eb3fa086c80edfed4ea8234a.pdf — BYD Seal specifications PDF (BYD Maroc). Seal specs per trim.
- https://byd-maroc.com/uploads/pages/fichiers/def280943de2cdb3dc7f36aaa396c537441a86eb.pdf — BYD Sealion 7 specifications PDF (BYD Maroc). Sealion 7 specs per trim.
- https://byd-maroc.com/uploads/pages/fichiers/d6c16522599cb8b414c24db0ab133e24be9e4769.pdf — BYD Atto 3 EVO specifications PDF (BYD Maroc). Atto 3 EVO specs per trim.
- https://byd-maroc.com/uploads/pages/fichiers/a755a6e0a7b70436693d92d4471e524c15eab4bf.pdf — BYD Seal U specifications PDF (BYD Maroc). Seal U DM-i specs per trim.
- https://byd-maroc.com/uploads/pages/fichiers/a54d437317a9c5211b697914ca0ba5715f5b9299.pdf — BYD Seal 5 specifications PDF (BYD Maroc). Seal 5 DM-i specs.
- https://byd-maroc.com/uploads/pages/fichiers/2b48c8c53842af3f73eb17f309dfb7c1b1c0c5c3.pdf — BYD Atto 2 specifications PDF (BYD Maroc). Atto 2 DM-i specs per trim.
- https://byd-maroc.com/uploads/pages/fichiers/f271d866cad2bc0db663111f756611d34d82b57e.pdf — BYD Sealion 5 specifications PDF (BYD Maroc). Sealion 5 DM-i specs per trim.
- https://byd-maroc.com/uploads/pages/fichiers/c9fc5c3a96b65edf1413a83af67a236b2cd5438d.pdf — BYD Ti 7 DM-p specifications PDF (BYD Maroc). Ti7 specs, DM-p designation, 5 seats, dimensions.
- https://byd-maroc.com/atto3 — BYD Atto 3 page (BYD Maroc). Atto 3 headline specs (204 CV, 310 Nm, 7.3 s, 420 km WLTP, DC 88 kW, 30-80% in 29 min).
- https://byd-maroc.com/sitemap.xml — BYD Maroc sitemap (outdated). Tang and T3 once had official pages; both now return 404.
- https://www.autonejma.ma/actualites/lancement-du-byd-ti7 — Auto Nejma - Lancement du BYD TI7. Ti7 launch event 19-20 September 2026.
- https://www.wandaloo.com/neuf/byd/ — Wandaloo - BYD neuve Maroc. Independent confirmation of the 11-model line-up and all trim prices (identical to official).
- https://www.wandaloo.com/neuf/byd/sealion-7/ — Wandaloo - BYD Sealion 7 prices. Sealion 7 Design RWD 489,900 and Sport AWD 549,900.
- https://www.wandaloo.com/neuf/byd/seal-5-phev/ — Wandaloo - BYD Seal 5 PHEV prices. Seal 5 Confort 259,900 and Design 279,900.
- https://www.wandaloo.com/neuf/byd/atto-3/fiche-technique/150-kw-confort/21467.html — Wandaloo - Atto 3 technical sheet. Atto 3 battery, top speed, dimensions, boot, seats.
- https://www.wandaloo.com/archive/byd/tang/ — Wandaloo archive - BYD Tang. Tang no longer sold; last price 709,900 DH.
- https://www.wandaloo.com/archive/byd/dolphin/ — Wandaloo archive - BYD Dolphin. Dolphin not sold or referenced in Morocco.
- https://www.wandaloo.com/neuf/denza/ — Wandaloo - DENZA neuve Maroc. DENZA B5, B8, Z9GT, Z9GT EV prices.
- https://www.wandaloo.com/neuf/denza/b5/ — Wandaloo - DENZA B5. B5 Excellence 629,900 and Signature 729,900.
- https://denza.ma/ — DENZA Maroc. DENZA model list (Z9GT, D9, B5, B8); no prices.
- https://www.moteur.ma/fr/neuf/voiture/byd/ — moteur.ma - BYD neuve au Maroc. Alternative (conflicting) starting prices; same 11 models; Tang absent from model cards.
- https://lematin.ma/automobile/atto-3-evo-et-sealion-5-byd-maroc-elargit-son-terrain-de-jeu/351602 — Le Matin, 2026-06-20 - Atto 3 Evo et Sealion 5. June 2026 launch and launch prices; Tang still in range at 709,900 at that date.
- https://fr.hespress.com/478501-byd-lance-les-modeles-atto-3-evo-et-sealion-5-au-maroc.html — Hespress, 2026-06-22 - Atto 3 EVO et Sealion 5. Launch prices 355,900 and 299,900.
- https://lematin.ma/automobile/byd-introduit-latto-2-dm-i-au-maroc/335527 — Le Matin, 2026-03-18 - Atto 2 DM-i. Atto 2 DM-i launch month and 259,900 launch price.
- https://aujourdhui.ma/automobile/byd-devoile-latto-2-dm-i-au-maroc-la-nouvelle-reference-hybride-debarque-au-maroc — Aujourd'hui Le Maroc, 2026-03-25 - Atto 2 DM-i. Atto 2 DM-i launch confirmation.
- https://lematin.ma/automobile/la-byd-seal-5-phev-desormais-disponible-au-maroc/331725 — Le Matin, 2026-02-24 - Seal 5 PHEV. Seal 5 availability date and both trim prices.
- https://www.lobservateur-automobiles.com/2026/09/12/byd-ti7-maroc-suv-hybride-auto-nejma/ — L'Observateur Automobiles, 2026-09-12 - Ti 7. Ti7 launch, 459,900 starting price, specs, '12 vehicles in catalogue'.
- https://lobservateur.info/article/115854/auto/auto-expo-2025-auto-nejma-lance-le-byd-sealion-7-100-electrique-au-maroc — L'Observateur, 2025-10-01 - Sealion 7 at Auto Expo 2025. Sealion 7 launch and both trim prices.
- https://lematin.ma/automobile/byd-seagull-la-citadine-electrique-qui-veut-secouer-le-marche-marocain/268914 — Le Matin, 2025-03-18 - Seagull. Seagull launch month, 209,900 launch price, CLTC remark.
- https://www.vh.ma/moteur/vh-moteur/le-byd-seal-u-dm-i-desormais-disponible-au-maroc/ — VH, 2024-06-20 - Seal U DM-i. Seal U DM-i launch month and prices.
- https://lematin.ma/automobile/byd-elargit-sa-gamme-electrique-au-maroc-avec-la-nouvelle-seal/205583 — Le Matin, 2023-12-20 - Seal. Seal launch month and launch prices; Dolphin announced for May 2024.
- https://lematin.ma/express/2023/voitures-electriques-byd-entree-marche-marocain/392146.html — Le Matin, 2023-07-13 - BYD enters Morocco. Brand launch with Atto 3, Han, Tang, T3 and their launch prices.
- https://lematin.ma/automobile/denza-debarque-au-maroc-avec-quatre-modeles-et-une-recharge-eclair/355900 — Le Matin, 2026-07-14 - Denza launch. DENZA launch, model prices incl. D9, Denza Z announced.

### Network, warranty, service, energy

- https://byd-maroc.com/reseau — BYD Maroc - Réseau / Nos showrooms. Official list of 9 showrooms with addresses and Google Maps short links
- https://byd-maroc.com/reseaudata.xml — BYD Maroc - map marker feed. Marker coordinates (found unreliable for Rabat, Marrakech, Oujda, Corniche; blank for Ba Hmad and Fès)
- https://maps.app.goo.gl/skvXCtEBasETaYnJ8 — Google Maps - BYD Casablanca Bahmad. Place pin 33.5973663,-7.5834971
- https://maps.app.goo.gl/PkzVf1kxEL3Cvrhh7 — Google Maps - BYD Casablanca Corniche / Auto Nejma. Place pin 33.600344,-7.6615859
- https://maps.app.goo.gl/Ukqrgc6aFkZWM36F6 — Google Maps - BYD (Bouskoura). Place pin 33.4997717,-7.6087963
- https://maps.app.goo.gl/zTyDtx8afYNQadra9 — Google Maps - BYD Auto Nejma (Rabat). Place pin 33.9945731,-6.8630718
- https://maps.app.goo.gl/6LK5DE84KspcLW4F8 — Google Maps - BYD Marrakech / Auto Nejma. Place pin 31.7157283,-7.9827091
- https://maps.app.goo.gl/S7N5uSMyGqiYzSoLA — Google Maps - BYD Tanger / Auto Nejma. Place pin 35.6849053,-5.9181002
- https://maps.app.goo.gl/9aWSVvwa4vJRW59j6 — Google Maps - BYD Oujda / Auto Nejma. Place pin 34.7681125,-1.9402673
- https://maps.app.goo.gl/oSpfpfwpMBzgBP3L7 — Google Maps - BYD Agadir / Auto Nejma. Place pin 30.4121751,-9.5414296
- https://www.autonejma.ma/notre-reseau — Auto Nejma - Notre Réseau. Embedded data for 13 group sites: names, addresses, phones, coordinates, per-brand showroom/atelier flags
- https://www.autonejma.ma/contact — Auto Nejma - Contact. Group phone 0801 020 020, fax, head office address and hours, branch list incl. Fès
- https://www.autonejma.ma/nos-marques?brand=byd — Auto Nejma - Nos marques: BYD. Confirms byd-maroc.com as the BYD brand site; exclusive distribution statement
- https://byd-maroc.com/assistance-byd — Assistance BYD Maroc. Roadside assistance number 0522106456, conditions, 6-year manufacturer warranty
- https://byd-maroc.com/contacez-nous — BYD Maroc - Contact. contact@byd-maroc.com; customer service Mon-Sat 9h00-18h00
- https://byd-maroc.com/information-legales — BYD Maroc - Informations légales. Site owned by AUTO NEJMA MAROC; head office address, phone, fax
- https://byd-maroc.com/test-drive — BYD Maroc - Réserver un essai. Selectable sites incl. Fès; current model list
- https://byd-maroc.com/reclamation — BYD Maroc - Réclamation. Selectable sites incl. Casablanca Lissasfa
- https://www.wandaloo.com/neuf/maroc/concessionnaire/byd/0,0,1.html — wandaloo - Distributeurs et concessionnaires BYD au Maroc. Third-party dealer directory (5 sites, phones incl. Tanger 0661993429)
- https://www.challenge.ma/auto-nejma-renforce-la-presence-de-byd-dans-quatre-grandes-villes-du-maroc-321207/ — Challenge - Auto Nejma renforce la présence de BYD dans quatre grandes villes (2026-06-13). Bahmad 2,000 m2 / 23 bays, Rabat, Fès 18 June, Oujda Km 6 RN2, Hakam partner, 15,000 km interval, <0.14 DH/km, 95 % parts
- https://lematin.ma/automobile/auto-nejma-accelere-le-deploiement-du-reseau-byd-au-maroc/350563 — Le Matin - Auto Nejma accélère le déploiement du réseau BYD (2026-06-14). Same network expansion facts; Rabat 9 + 8 bays
- https://www.wandaloo.com/autonews/byd/modele/le-reseau-byd-maroc-s-etend-a-casablanca-rabat-fes-et-oujda/4879.html — wandaloo - Le réseau BYD Maroc s'étend (2026-06-14). 57 Boulevard Bahmad; Oujda opened; service commitments
- https://consonews.ma/lancements/auto-nejma-accelere-le-deploiement-du-reseau-byd-avec-quatre-nouvelles-implantations-au-maroc — Consonews - quatre nouvelles implantations (2026-06-16). 15,000 km service interval wording; site statuses
- https://autoactu.ma/2026/07/21/byd-au-maroc-auto-nejma-multiplie-les-points-de-service-a-casablanca-rabat-fes-et-oujda/ — AutoActu - Auto Nejma multiplie les points de service (2026-07-21). Rabat showroom opened; service interval; Hakam
- https://www.leguideauto.ma/le-mag/l-actualite/reseau-byd-maroc-2026-nouveaux-showrooms-et-centres-sav-a-casablanca-rabat-fes-et-oujda/H5YLJeaV44 — Le Guide Auto - Réseau BYD Maroc 2026 (2026-06-13). Fès address: Borj Fès, RDC, local N R8, Agdal; Bouskoura 'à côté de BO Village'
- https://www.lavieeco.com/affaires/entreprises/agadir-auto-nejma-investit-90-mdh-dans-une-nouvelle-succursale/ — La Vie Éco - Agadir: Auto Nejma investit 90 MDH (2025-07-11). Agadir site: 12,000 m2, BYD flagship, 12 chargers (4 public), 16 bays
- https://nominatim.openstreetmap.org/search?format=json&q=Borj%20Fez&countrycodes=ma — OSM Nominatim - Borj Fez. Approx coordinates of the Borj Fès mall (34.0459197,-4.9948051); reverse geocoding cross-checks of all other pins
- https://fr.le360.ma/lifestyle/byd-muscle-son-offensive-au-maroc-avec-deux-nouveaux-suv-atto-3-evo-et-sealion-5_SLMU4O3ZEZFVLG2W2PL6TFASIQ/ — Le360 - BYD: Atto 3 Evo et Sealion 5 (2026-06-20). Warranty 6 yr/150,000 km vehicle, 8 yr/200,000 km battery; network cities
- https://www.wandaloo.com/autonews/byd/atto-3/le-chinois-byd-lance-sa-grande-offensive-electrique-au-maroc-/4124.html — wandaloo - BYD lance son offensive au Maroc (2023-07-15). Same 2023 warranty terms
- https://www.byd.com/material/byd-site/fr/pdfs/garantie/Manuel_de_garantie_limite%CC%81e_BYD-FR_2026.pdf — BYD France - Manuel de garantie limitée 2026. INTERNATIONAL reference: 72 mo/150,000 km base; battery 96 mo/250,000 km SOH>=70 %; drive unit 96 mo/150,000 km; anti-corrosion 144 mo
- https://www.byd.com/fr/entretien-et-reparation/Garantie-constructeur — BYD France - Garantie constructeur. INTERNATIONAL reference; terms 'selon modèle'
- https://kherba.com/tarifs — Kherba - Prix de l'électricité au Maroc (updated 2026-11-30). ONEE residential tiers 0.9010-1.5958 DH/kWh TTC (third-party)
- https://atlasrecharge.com/blog/recharger-chez-soi-maroc-cout-electricite-2026 — Atlas Recharge - Recharger chez soi au Maroc (updated 2026-11-15). Same tier table (cites kherba)
- https://www.challenge.ma/le-vrai-cout-de-lelectricite-au-maroc-321054/ — Challenge - Le vrai coût de l'électricité au Maroc (2026-06-10). Electricity VAT path 14->16->18->20 % (2026) with TTC prices held constant
- https://ovoiture.ma/articles/borne-recharge-maroc-carte/ — O'Voiture - Bornes de recharge au Maroc (2026-05-29). Indicative public AC/DC price ranges per kWh
- https://autovolt.ma/combien-coute-une-recharge-de-voiture-electrique-au-maroc/ — Autovolt - Combien coûte une recharge au Maroc. Indicative public charging ranges (unsourced)
- https://www.bornerecharge.ma/conseils-pour-ceux-qui-prendront-lautoroute-en-voiture-electrique-cet-ete-au-maroc/ — bornerecharge.ma - conseils autoroute (2025-07-13). FastVolt ~2.5 DH/min; some Shell/Total/Kilowatt chargers free
- https://medias24.com/2026/11/30/carburants-une-baisse-dun-dirham-sur-le-gasoil-des-ce-1er-decembre-1796975 — Médias24 - Le gasoil baisse de 1 DH et l'essence de 50 centimes ce 1er décembre (2026-11-30). Diesel 15.20-15.75 DH/L in Casablanca, petrol ~14.20 DH/L from 1 Dec 2026
- https://lematin.ma/economie/prix-des-carburants-le-gasoil-baisse-de-1dh-et-lessence-de-50-centimes/378492 — Le Matin - Prix des carburants (2026-11-30). Diesel ~15.50, petrol ~14.10 DH/L from 1 Dec 2026
- https://fr.le360.ma/economie/carburants-les-prix-repartent-a-la-baisse-des-lundi-le-gasoil-creuse-lecart-avec-lessence_SYNLY7ZWAVFEPITNTV6MWJRWI4/ — Le360 - Carburants (2026-11-15). Brand prices in Casablanca from 16 Nov 2026 (baseline before the 1 Dec cut)

### Charging

- https://overpass-api.de/api/interpreter — OpenStreetMap via Overpass API (amenity=charging_station in Morocco area). 25 OSM charging_station elements, tags and last-edit timestamps; supplementary query for fuel:electricity / man_made=charge_point (unverified list).
- https://nominatim.openstreetmap.org/ — Nominatim (OSM) reverse and forward geocoding. City/province/region of every station (reverse, zoom 16) and coordinates of 36 reference cities for nearest_major_city.
- https://www.fastvolt.ma/carte — FastVolt — Carte des bornes (page data served at https://www.fastvolt.ma/api/pages). 100 charger records with coordinates, hardware, kW and connector counts; grouped into 62 sites.
- https://www.fastvolt.ma/HowIts — FastVolt — Comment ça marche (pricing). DC 2.50 MAD/min, AC 0.50 MAD/min.
- https://www.fastvolt.ma/FAQ — FastVolt — FAQ. App/RFID start, wallet (min 50 MAD), Type 2 + CCS2 compatibility, CHAdeMO caveat, own cable for AC, support hours.
- https://www.wandaloo.com/autonews/marque/modele/fastvolt-introduit-la-borne-de-recharge-ultra-rapide-de-360-kw--une-premiere-au-maroc/4774.html — Wandaloo, 24 Dec 2025 — FastVolt 360 kW charger. 360 kW unit at Afriquia Al Boustane (Bouznika); network size 65 stations / 56 DC / 47 AC.
- https://supercharge.info/service/supercharge/allSites — supercharge.info open data. 6 open + 7 planned Tesla Supercharger sites in Morocco: addresses, stalls, opening dates, otherEVs=false.
- https://www.tesla.com/findus/list/superchargers/Morocco — Tesla — Superchargers in Morocco (seen via search snippets only; HTTP 403 to direct fetch). Six cities; Casablanca: 4 stalls up to 150 kW, 24/7, Onomo Hotel car park.
- https://www.electrive.com/2026/02/06/tesla-opens-first-african-location-in-morocco/ — electrive, 6 Feb 2026. Six operational Supercharger locations in Morocco.
- https://find.shell.com/ma — Shell station locator (shellretaillocator.geoapp.me API). 426 Shell stations in Morocco; 2 categorised 'Conventional Fuel Site with EV' with coordinates.
- https://www.wandaloo.com/autonews/marque/modele/la-station-service-shell-al-jazira-recoit-la-premiere-certification-hqe-en-afrique/4646.html — Wandaloo, 3 Jun 2025 — Shell Al Jazira. First Shell Recharge fast-charging installation of Vivo Energy in Africa, at Al Jazira.
- https://totalenergies.ma/trouver-une-station-service-totalenergies — TotalEnergies Maroc station locator (Woosmap). 377 stations, none with an EV attribute.
- https://www.wandaloo.com/autonews/marque/modele/15-stations-service-total-maroc-dotees-de-bornes-de-recharge-electriques/2353.html — Wandaloo, 2 Jul 2018 — Total Maroc chargers. 15 chargers 22–50 kW by Engie; stations not named.
- https://fr.le360.ma/economie/bornes-de-recharge-pour-ve-pourquoi-le-maroc-doit-monter-en-charge-pour-accelerer-son-virage_W7SQPEJWKFG4HIE7IQKXMO2MDQ/ — Le360, 21 Jul 2024. ~1,500 AC and <100 DC chargers nationally; per-minute billing 2.5/0.5 DH; only ONEE/régies may sell electricity; EV I-Smart figures.
- https://autoactu.ma/2026/01/10/bornes-recharge-maroc-carte-villes-conseils-2026/ — AutoActu, 10 Jan 2026. Kilowatt '94 points on 40 sites' claim (unsourced); general landscape.
- https://web.archive.org/web/20251128163527/https://kilowatt.ma/ — Wayback Machine — kilowatt.ma (Nov 2025). Kilowatt site structure; station API not archived; live site offline 2026-12-01.
- https://fnh.ma/article/developpement-durable/adm-installation-des-premieres-bornes-pour-la-recharge-des-vehicules-electriques — Finances News Hebdo, 16 Mar 2018 — Green Miles. 37 units / 74 points on Tanger–Agadir; partners.
- https://electromaps.com/fr/stations-de-recharge/maroc — Electromaps — Morocco. Coverage cross-check only: 103 stations listed by prefecture.
- https://byd-maroc.com/reseau — BYD Maroc — Réseau. Showroom list; no charging mention.
- https://byd-maroc.com/download/brochure/seal — BYD Maroc brochures / spec sheets (Seal, Seagull, Han, Sealion 7, Atto 3 Evo). Charge port CCS2; AC/DC max power per model.
- https://lematin.ma/automobile/auto-nejma-accelere-le-deploiement-du-reseau-byd-au-maroc/350563 — Le Matin, 14 Jun 2026 — Auto Nejma BYD network. New BYD sites; no mention of charging stations.
- https://www.wandaloo.com/autonews/denza/modele/le-flash-charging-et-4-modeles-pour-signer-l-arrivee-de-denza-au-maroc/4908.html — Wandaloo, 22 Jul 2026 — Denza / Flash Charging. Flash Charging announced; most powerful charger currently available in Morocco is 360 kW; no station locations.

Map data and some station positions: © OpenStreetMap contributors, ODbL 1.0.
