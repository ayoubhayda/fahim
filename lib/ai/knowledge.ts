import "server-only";
import type { CarModel, Place } from "@/lib/data/catalog";
import type { LoadedSettings } from "@/lib/data/settings";
import { formatPhone } from "@/lib/phone";

const n = (v: number) => v.toLocaleString("en-US");

function modelLine(m: CarModel): string {
  const s = m.specs;
  const bits = [
    `${m.name} [id ${m.id}] — ${m.bodyClass.en ?? m.bodyClass.fr}, ${m.powertrain === "EV" ? "100% electric" : `${m.powertrain} plug-in hybrid`}`,
    m.priceFromMad ? `from ${n(m.priceFromMad)} MAD` : "price on request",
    m.trims.length > 1 ? `trims: ${m.trims.map((t) => `${t.name}${t.priceMad ? ` ${n(t.priceMad)}` : ""}`).join(" / ")}` : null,
    s.batteryKwh ? `battery ${s.batteryKwh} kWh` : null,
    s.rangeKm ? `electric range ${s.rangeKm} km${s.rangeCycle ? ` (${s.rangeCycle})` : ""}` : null,
    s.combinedRangeKm ? `combined range ${n(s.combinedRangeKm)} km` : null,
    s.powerHp ? `${s.powerHp} hp` : null,
    s.zeroTo100 ? `0-100 in ${s.zeroTo100} s` : null,
    s.dcKw ? `DC charging up to ${s.dcKw} kW${s.dcTime ? ` (${s.dcTime})` : ""}` : m.powertrain !== "EV" ? "AC charging only" : null,
    s.acKw ? `AC ${s.acKw} kW` : null,
    s.bootL ? `boot ${s.bootL} L` : null,
  ].filter(Boolean);
  return `- ${bits.join("; ")}. ${m.highlight.en ?? m.highlight.fr}`;
}

function showroomLine(p: Place): string {
  const services = [p.services.includes("test") ? "sales and test drives" : null, p.services.includes("service") ? "after-sales workshop" : null].filter(Boolean).join(", ");
  return `- ${p.name.fr} [id ${p.id}${p.city ? `, city ${p.city}` : ""}] — ${p.address.fr}; ${services}${p.phone ? `; tel ${formatPhone(p.phone)}` : ""}${p.approx ? " (address to be confirmed)" : ""}`;
}

/**
 * Facts Fahim may state. Built from the catalogue and settings in the database,
 * so it stays true when Auto Nejma updates a price, an address or a number.
 */
export function buildKnowledge(models: CarModel[], places: Place[], settings: LoadedSettings): string {
  const showrooms = places.filter((p) => p.type === "showroom");
  const chargers = places.filter((p) => p.type === "charger");
  const dc = chargers.filter((c) => c.charger?.category === "DC").length;
  const c = settings.contacts;
  const w = settings.warranty;
  const verified = models[0]?.verifiedAt ?? "2026-12-01";
  return `BYD in Morocco is distributed exclusively by Auto Nejma (Hakam family group), which also represents Mercedes-Benz, smart and DENZA. Official site: byd-maroc.com.

RANGE AND LIST PRICES (byd-maroc.com, checked ${verified}; "prix conseillé", registration fees not included; may change). These are the only prices you may quote, always as "from" list prices:
${models.map(modelLine).join("\n")}
Not sold by BYD Maroc today: Dolphin, Tang. DENZA is a separate premium brand with its own showrooms; for DENZA send the user to Auto Nejma.
For anything more detailed about a model (dimensions, charging times, trims), call get_model_specs. If a figure is not in the data, say you do not have it rather than guessing.

AUTO NEJMA BYD SITES:
${showrooms.map(showroomLine).join("\n")}

WARRANTY (Morocco): vehicle ${w.vehicle.years} years or ${n(w.vehicle.km)} km; traction battery ${w.battery.years} years or ${n(w.battery.km)} km (announced for the recent models; the customer's contract is the reference). Roadside assistance is included during the manufacturer warranty. Blade (LFP) battery.
SERVICE: indicative interval every ${n(settings.service.intervalKm)} km or ${settings.service.intervalMonths} months; the exact schedule comes from the BYD maintenance booklet and Auto Nejma.
CONTACT NUMBERS (public, from byd-maroc.com): BYD customer line ${formatPhone(c.sales.phone)}; roadside assistance 24/7 ${formatPhone(c.assist.phone)}. Emergency services in Morocco: 15 (ambulance / civil protection), 19 (police), 177 (gendarmerie).
CHARGING: all BYD models sold in Morocco use a Type 2 plug for AC and CCS2 for DC (the Seal 5, Atto 2 and Sealion 5 DM-i hybrids charge on AC only). At home: a 7 kW wallbox or a domestic socket; home electricity costs roughly 0.90 to 1.60 MAD/kWh depending on the monthly band. Public network known to the app: ${chargers.length} stations (${dc} DC fast), mostly FastVolt at Afriquia stations and malls, 50 to 100 kW DC and 22 kW AC, billed per minute (about 2.50 MAD/min DC, 0.50 MAD/min AC, via the FastVolt app). Use find_charging for stations near a city. Station details are indicative: tell the user to check the operator's app before a long trip.
FINANCING: ${settings.finance.annualRatePct !== null ? `the lender's indicative annual rate is ${settings.finance.annualRatePct}%` : "the lender's rate is not published in the app; never state a rate"}. The app has a finance calculator on the home screen where the user enters the rate their bank quoted.`;
}
