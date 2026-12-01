import { describe, expect, it } from "vitest";
import { profilePatchSchema, resolveModelId } from "@/lib/services/profile";

const models = [
  { id: "seagull", name: "BYD Seagull" },
  { id: "atto-2-dm-i", name: "BYD Atto 2 DM-i" },
  { id: "seal-5-dm-i", name: "BYD Seal 5 DM-i" },
  { id: "sealion-7", name: "BYD Sealion 7" },
];

describe("resolveModelId", () => {
  it.each([
    ["seagull", "seagull"],
    ["BYD Seagull", "seagull"],
    ["Seagull", "seagull"],
    ["  sea gull ", "seagull"],
    ["Atto 2", "atto-2-dm-i"],
    ["atto2 dmi", "atto-2-dm-i"],
    ["BYD ATTO 2 DM-I", "atto-2-dm-i"],
    ["seal-5-dm-i", "seal-5-dm-i"],
    ["Seal 5 hybride", "seal-5-dm-i"],
    ["Sealion 7", "sealion-7"],
  ])("matches %j to %s", (input, id) => {
    expect(resolveModelId(input, models)).toBe(id);
  });

  it("leaves models outside the catalogue as free text", () => {
    expect(resolveModelId("Dolphin", models)).toBeNull();
    expect(resolveModelId("Seal", models)).toBeNull();
    expect(resolveModelId("", models)).toBeNull();
    expect(resolveModelId("BYD", models)).toBeNull();
  });
});

describe("profilePatchSchema", () => {
  it("accepts a partial patch and coerces numbers", () => {
    expect(profilePatchSchema.parse({ name: "  Salma   B. ", km: "18600" })).toEqual({ name: "Salma B.", km: 18_600 });
  });
  it("strips markup and control characters from text", () => {
    expect(profilePatchSchema.parse({ name: "<b>Salma</b>\u0000" }).name).toBe("b Salma /b");
  });
  it("refuses impossible values", () => {
    expect(profilePatchSchema.safeParse({ city: "paris" }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ km: -5 }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ km: 9_999_999 }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ purchaseDate: "2026-02-30" }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(profilePatchSchema.safeParse({ name: "x".repeat(61) }).success).toBe(false);
  });
  it("drops fields nobody may set through a profile patch", () => {
    expect(profilePatchSchema.parse({ name: "A", role: "staff", isDemo: true, kind: "owner", userId: "someone-else" })).toEqual({ name: "A" });
  });
});
