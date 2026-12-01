import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { profiles } from "@/lib/db/schema";
import { json, viewerFromRequest } from "@/lib/http";
import { readImage } from "@/lib/storage";

/** Serves a photo to the person who sent it, or to Auto Nejma staff. Never public. */
export async function GET(req: Request, ctx: RouteContext<"/api/files/[id]">) {
  const viewer = await viewerFromRequest(req);
  if (!viewer) return json({ error: "unauthorized" }, 401);
  const { id } = await ctx.params;
  const image = await readImage(id, viewer.role === "staff" ? undefined : viewer.userId);
  if (!image) return json({ error: "not_found" }, 404);
  if (viewer.role === "staff" && viewer.isDemo && image.userId !== viewer.userId) {
    // The demo sales view only ever sees demo customers.
    const [owner] = await getDb().select({ isDemo: profiles.isDemo }).from(profiles).where(eq(profiles.userId, image.userId)).limit(1);
    if (!owner?.isDemo) return json({ error: "not_found" }, 404);
  }
  return new Response(Buffer.from(image.bytes), {
    headers: { "content-type": image.mime, "cache-control": "private, max-age=86400, immutable", "x-content-type-options": "nosniff", "content-disposition": "inline" },
  });
}
