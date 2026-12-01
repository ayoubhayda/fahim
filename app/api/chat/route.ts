import { z } from "zod";
import { runTurn, type TurnEvent } from "@/lib/ai/agent";
import { loadSettings } from "@/lib/data/settings";
import type { MessagePart } from "@/lib/db/schema";
import { activeViewerFromRequest, json, sameOrigin } from "@/lib/http";
import { isLocale } from "@/lib/i18n/config";
import { guard, guardStatus } from "@/lib/security/arcjet";
import { activeConversation, addMessage, answerStep } from "@/lib/services/conversations";
import { consume } from "@/lib/services/usage";
import { ownedImageIds } from "@/lib/storage";

export const maxDuration = 120;

const bodySchema = z.object({
  text: z.string().max(2000).default(""),
  imageIds: z.array(z.string()).max(3).default([]),
  via: z.enum(["text", "voice", "action"]).default("text"),
  mode: z.enum(["chat", "call"]).default("chat"),
  locale: z.string(),
  step: z.object({ id: z.string().max(64), answer: z.enum(["fixed", "not_fixed", "photo"]) }).optional(),
});

/**
 * One message to Fahim, answered as a stream of server-sent events:
 *   delta (text as it is written) · part (a card to show) · done · error
 * The Anthropic key never leaves the server, and every tool runs here for the signed-in person only.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const viewer = await activeViewerFromRequest(req);
  if (!viewer) return json({ error: "unauthorized" }, 401);
  const gate = await guard("chat", viewer.userId, req);
  if (!gate.ok) return json({ error: gate.reason }, guardStatus(gate.reason));

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !isLocale(parsed.data.locale)) return json({ error: "invalid" }, 400);
  const { text, via, mode, step } = parsed.data;
  const locale = parsed.data.locale;
  const imageIds = await ownedImageIds(viewer.userId, parsed.data.imageIds);
  if (!text.trim() && !imageIds.length) return json({ error: "invalid" }, 400);

  const settings = await loadSettings();
  if (!(await consume(viewer.userId, "chat_messages", 1, settings.limits.chatPerDay))) return json({ error: "quota" }, 429);
  if (imageIds.length && !(await consume(viewer.userId, "images", imageIds.length, settings.limits.imagesPerDay))) return json({ error: "quota" }, 429);

  const conversationId = (await activeConversation(viewer.userId, locale))!;
  if (step) await answerStep(viewer.userId, conversationId, step.id, step.answer);
  const parts: MessagePart[] = imageIds.map((fileId) => ({ type: "image", fileId }));
  const userMessageId = await addMessage({ conversationId, role: "user", text: text.trim(), parts, via });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (event: TurnEvent | { type: "start"; userMessageId: string }) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          open = false;
        }
      };
      send({ type: "start", userMessageId });
      try {
        await runTurn({ viewer, locale, conversationId, mode, signal: req.signal, emit: send });
      } catch (err) {
        console.error("[chat] turn crashed:", err);
        send({ type: "error", code: "failed" });
      }
      open = false;
      try {
        controller.close();
      } catch {
        // already closed by the client
      }
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no", connection: "keep-alive" },
  });
}
