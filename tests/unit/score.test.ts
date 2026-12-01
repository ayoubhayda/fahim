import { describe, expect, it } from "vitest";
import { computeLeadScore, favouriteModel, type Qualification, type ScoreEvent } from "@/lib/domain/score";

const prices: Record<string, number> = { seagull: 199_900, "sealion-7": 520_000 };
const opts = (marketingConsent: boolean) => ({ marketingConsent, priceOf: (id: string) => prices[id] ?? null });
const ev = (type: ScoreEvent["type"], modelId: string | null = null): ScoreEvent => ({ type, modelId });
const qual = (q: Partial<Qualification>): Qualification => ({ budgetMad: null, timeline: null, payment: null, models: [], ...q });

describe("computeLeadScore", () => {
  it("is zero and cold for someone who did nothing and gave no consent", () => {
    expect(computeLeadScore([], null, opts(false))).toEqual({ score: 0, tier: "cold", reasons: [], favModelId: null });
  });

  it("gives the opt-in alone four points", () => {
    const s = computeLeadScore([], null, opts(true));
    expect(s.score).toBe(4);
    expect(s.tier).toBe("cold");
    expect(s.reasons).toEqual([{ key: "optin", points: 4 }]);
  });

  it("adds up the reference weights and sorts the reasons by weight", () => {
    const s = computeLeadScore(
      [ev("test", "sealion-7"), ev("finSend", "sealion-7"), ev("fin", "sealion-7"), ev("cmp"), ev("open"), ev("open")],
      qual({ timeline: "now", budgetMad: 520_000 }),
      opts(true),
    );
    // test 25 + finSend 15 (fin not counted twice) + cmp 6 + now 20 + budget 8 + back 4 + optin 4
    expect(s.score).toBe(82);
    expect(s.tier).toBe("hot");
    expect(s.favModelId).toBe("sealion-7");
    expect(s.reasons.map((r) => r.key)).toEqual(["test", "time", "finSend", "budget", "cmp", "back", "optin"]);
    expect(s.reasons.find((r) => r.key === "fin")).toBeUndefined();
  });

  it("counts the calculator only when no finance request was sent", () => {
    expect(computeLeadScore([ev("fin", "seagull")], null, opts(false)).reasons).toEqual([{ key: "fin", points: 8 }]);
  });

  it("splits tiers at 30 and 60", () => {
    expect(computeLeadScore([ev("test")], null, opts(true)).tier).toBe("cold"); // 29
    expect(computeLeadScore([ev("test"), ev("cmp")], null, opts(false)).tier).toBe("warm"); // 31
    expect(computeLeadScore([ev("test"), ev("trade"), ev("finSend"), ev("cmp")], null, opts(false)).score).toBe(61);
    expect(computeLeadScore([ev("test"), ev("trade"), ev("finSend"), ev("cmp")], null, opts(false)).tier).toBe("hot");
  });

  it("needs two different models viewed, and caps the bonus", () => {
    expect(computeLeadScore([ev("view", "a"), ev("view", "a")], null, opts(false)).score).toBe(0);
    expect(computeLeadScore([ev("view", "a"), ev("view", "b")], null, opts(false)).score).toBe(4);
    expect(computeLeadScore(["a", "b", "c", "d", "e"].map((m) => ev("view", m)), null, opts(false)).score).toBe(6);
  });

  it("only rewards a budget that reaches 90 % of the favourite model's price", () => {
    const enough = computeLeadScore([ev("view", "seagull")], qual({ budgetMad: 180_000 }), opts(false));
    const short = computeLeadScore([ev("view", "seagull")], qual({ budgetMad: 150_000 }), opts(false));
    expect(enough.reasons).toContainEqual({ key: "budget", points: 8 });
    expect(short.reasons.find((r) => r.key === "budget")).toBeUndefined();
  });

  it("scores the buying horizon", () => {
    const points = (timeline: Qualification["timeline"]) => computeLeadScore([], qual({ timeline }), opts(false)).score;
    expect(points("now")).toBe(20);
    expect(points("1-3m")).toBe(12);
    expect(points("3-6m")).toBe(6);
    expect(points(null)).toBe(0);
  });

  it("never exceeds 100", () => {
    const everything = [ev("test", "seagull"), ev("visit"), ev("trade"), ev("finSend", "seagull"), ev("cmp"), ev("sales"), ev("open"), ev("open"), ev("open"), ev("view", "a"), ev("view", "b"), ev("view", "c")];
    const s = computeLeadScore(everything, qual({ timeline: "now", budgetMad: 900_000 }), opts(true));
    expect(s.reasons.reduce((n, r) => n + r.points, 0)).toBeGreaterThan(100);
    expect(s.score).toBe(100);
  });
});

describe("favouriteModel", () => {
  it("weighs a test drive above page views", () => {
    expect(favouriteModel([ev("view", "a"), ev("view", "a"), ev("view", "a"), ev("test", "b")], null)).toBe("b");
  });
  it("counts the models named while talking to Fahim", () => {
    expect(favouriteModel([ev("view", "a")], qual({ models: ["b"] }))).toBe("b");
  });
  it("is null without any signal", () => {
    expect(favouriteModel([ev("open"), ev("cmp")], null)).toBeNull();
  });
});
