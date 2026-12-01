import "server-only";
import { getActiveViewer, type ActiveViewer } from "@/lib/auth/session";
import { guard } from "@/lib/security/arcjet";
import type { Subject } from "@/lib/services/sales";

export type Fail<E extends string = never> = { ok: false; error: "unauthorized" | "rate_limited" | "invalid" | "failed" | E };

/** Every action starts here: a signed-in person who finished sign-up, and not a bot hammering the endpoint. */
export async function actor(): Promise<{ viewer: ActiveViewer } | Fail> {
  const viewer = await getActiveViewer();
  if (!viewer) return { ok: false, error: "unauthorized" };
  const gate = await guard("action", viewer.userId);
  if (!gate.ok) return { ok: false, error: "rate_limited" };
  return { viewer };
}

export const subjectOf = (v: ActiveViewer): Subject => ({ userId: v.userId, kind: v.kind, marketing: v.consents.marketing.granted });
