import "server-only";
import { getAuth } from "@/lib/auth";
import { loadViewer, type ActiveViewer, type Viewer } from "@/lib/auth/session";

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });

/** Session lookup for route handlers, from the request's own cookies. */
export async function viewerFromRequest(req: Request): Promise<Viewer | null> {
  const session = await getAuth().api.getSession({ headers: req.headers });
  if (!session?.user) return null;
  return loadViewer(session.user.id, (session.user as { phoneNumber?: string | null }).phoneNumber ?? null);
}

export async function activeViewerFromRequest(req: Request): Promise<ActiveViewer | null> {
  const v = await viewerFromRequest(req);
  if (!v || !v.kind || !v.consents.data_processing.granted) return null;
  return v as ActiveViewer;
}

/**
 * Cookie-authenticated endpoints only accept calls from our own pages.
 * Browsers always send Origin on cross-site POSTs, so a mismatch is a forged request.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
