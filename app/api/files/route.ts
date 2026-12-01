import { loadSettings } from "@/lib/data/settings";
import { activeViewerFromRequest, json, sameOrigin } from "@/lib/http";
import { guard, guardStatus } from "@/lib/security/arcjet";
import { consume } from "@/lib/services/usage";
import { MAX_IMAGE_BYTES, saveImage } from "@/lib/storage";

export const maxDuration = 30;

/**
 * Photo upload (chat and trade-in). Body: the image bytes, already resized in the browser.
 * ?purpose=chat|trade_in. The type is checked from the bytes themselves.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const viewer = await activeViewerFromRequest(req);
  if (!viewer) return json({ error: "unauthorized" }, 401);
  const gate = await guard("upload", viewer.userId, req);
  if (!gate.ok) return json({ error: gate.reason }, guardStatus(gate.reason));

  const purpose = new URL(req.url).searchParams.get("purpose");
  if (purpose !== "chat" && purpose !== "trade_in") return json({ error: "invalid" }, 400);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_IMAGE_BYTES) return json({ error: "too_large" }, 413);
  const bytes = new Uint8Array(await req.arrayBuffer());

  const settings = await loadSettings();
  if (!(await consume(viewer.userId, "uploads", 1, settings.limits.uploadsPerDay))) return json({ error: "quota" }, 429);
  const saved = await saveImage(viewer.userId, purpose, bytes);
  if ("error" in saved) return json({ error: saved.error === "size" ? "too_large" : "invalid" }, saved.error === "size" ? 413 : 415);
  return json({ id: saved.id });
}
