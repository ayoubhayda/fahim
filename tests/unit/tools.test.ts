import { describe, expect, it } from "vitest";
import type { ActiveViewer } from "@/lib/auth/session";
import { runTool, TOOLS, toolSpecs, type ToolContext } from "@/lib/ai/tools";

const consent = (granted: boolean) => ({ granted, at: granted ? new Date("2026-11-20T10:00:00Z") : null });
const viewer = (kind: "owner" | "guest", marketing: boolean): ActiveViewer =>
  ({
    userId: "u1",
    phone: "+212611223344",
    role: "customer",
    kind,
    name: "Test",
    city: "casa",
    locale: "da",
    isDemo: false,
    vehicle: null,
    consents: { data_processing: consent(true), marketing: consent(marketing), whatsapp: consent(false) },
  }) as ActiveViewer;

const names = (v: ActiveViewer) => toolSpecs(v).map((t) => t.name);

describe("Fahim's tools", () => {
  it("offers lead qualification only to guests who accepted marketing analysis", () => {
    expect(names(viewer("guest", true))).toContain("qualify_lead");
    expect(names(viewer("guest", false))).not.toContain("qualify_lead");
    expect(names(viewer("owner", true))).not.toContain("qualify_lead");
    expect(names(viewer("owner", false))).not.toContain("qualify_lead");
  });

  it("gives everyone the tools that act on their own account", () => {
    for (const v of [viewer("owner", false), viewer("guest", false), viewer("guest", true)]) {
      expect(names(v)).toEqual(expect.arrayContaining(["book_appointment", "first_free_slot", "find_charging", "find_showroom", "get_model_specs", "show_step", "update_profile", "send_to_sales", "handoff"]));
    }
  });

  it("sends the API a clean JSON schema with a real description for every tool", () => {
    const specs = toolSpecs(viewer("guest", true));
    expect(specs).toHaveLength(TOOLS.length);
    expect(new Set(specs.map((s) => s.name)).size).toBe(specs.length);
    for (const s of specs) {
      expect(s.name).toMatch(/^[a-z_]{3,64}$/);
      expect(s.description.length, s.name).toBeGreaterThan(40);
      expect(s.input_schema.type, s.name).toBe("object");
      expect("$schema" in s.input_schema, s.name).toBe(false);
    }
  });

  it("never lets a tool name the person it acts for", () => {
    for (const s of toolSpecs(viewer("guest", true))) {
      const props = Object.keys((s.input_schema.properties as Record<string, unknown> | undefined) ?? {});
      expect(props.filter((p) => /user_?id|phone|score|role/i.test(p)), s.name).toEqual([]);
    }
  });

  it("refuses unknown tools and tools this person may not use, without running anything", async () => {
    const ctx = { viewer: viewer("owner", false) } as ToolContext;
    expect(await runTool("delete_everything", {}, ctx)).toMatchObject({ isError: true });
    expect(await runTool("qualify_lead", { budget_mad: 500000 }, ctx)).toMatchObject({ isError: true });
  });

  it("refuses malformed input instead of acting on it", async () => {
    const ctx = { viewer: viewer("guest", true), models: [], places: [], imageIds: [], locale: "da", conversationId: "c1" } as unknown as ToolContext;
    const out = await runTool("book_appointment", { type: "teleport", date: "tomorrow" }, ctx);
    expect(out.isError).toBe(true);
  });
});
