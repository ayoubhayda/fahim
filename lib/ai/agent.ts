import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { ActiveViewer } from "@/lib/auth/session";
import { loadModels, loadPlaces } from "@/lib/data/catalog";
import { loadSettings } from "@/lib/data/settings";
import type { MessagePart, messages as messagesTable } from "@/lib/db/schema";
import { bookableDays } from "@/lib/domain/calendar";
import { todayIso } from "@/lib/domain/dates";
import { env } from "@/lib/env";
import { getMessages } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n/config";
import { listBookings } from "@/lib/services/bookings";
import { addMessage, loadHistory } from "@/lib/services/conversations";
import { readImage } from "@/lib/storage";
import { buildContext, buildPersona } from "./prompt";
import { runTool, toolSpecs, type ToolContext } from "./tools";

type Row = typeof messagesTable.$inferSelect;
type Block = Anthropic.Beta.Messages.BetaContentBlockParam;
/** A user or assistant message with block content (we never send mid-conversation system messages). */
type Param = { role: "user" | "assistant"; content: Block[] };

declare global {
  var __fahimAnthropic: Anthropic | undefined;
}

export function anthropic(): Anthropic {
  const workspace = env.anthropicWorkspaceId;
  globalThis.__fahimAnthropic ??= new Anthropic({
    apiKey: env.anthropicKey,
    // Streaming answers start within seconds: a request that has not begun by then is retried once, not waited for.
    maxRetries: 1,
    timeout: 30_000,
    // An organization-scoped key has to name its workspace on every request.
    defaultHeaders: workspace ? { "anthropic-workspace-id": workspace } : undefined,
  });
  return globalThis.__fahimAnthropic;
}

/** Turns the provider's configuration errors into one line that says what to fix. */
export function explainAnthropicError(err: unknown): string | null {
  if (!(err instanceof Anthropic.APIError)) return null;
  const message = String(err.message);
  if (/not scoped to a workspace/i.test(message)) {
    return "ANTHROPIC_API_KEY is scoped to the whole organization, so Anthropic needs to know which workspace to use. Add ANTHROPIC_WORKSPACE_ID=wrkspc_… (Claude Console → Settings → Workspaces → ID), or use a key scoped to one workspace. See README.md → Environment variables.";
  }
  if (/valid workspace ID|Workspace `.*` not found/i.test(message)) {
    return "ANTHROPIC_WORKSPACE_ID does not name a workspace this key can use. Copy the ID from Claude Console → Settings → Workspaces.";
  }
  if (err.status === 401) return "ANTHROPIC_API_KEY was refused (expired, disabled or mistyped). Create a new key in the Claude Console.";
  if (err.status === 403) return "The account behind ANTHROPIC_API_KEY is not allowed to send messages in this workspace.";
  return null;
}

/** Declined requests are retried once on Anthropic's default substitute model, server-side. */
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";

const MAX_STEPS = 6;
/** A reply that goes silent for this long mid-stream is abandoned, so the person is told to try again instead of waiting. */
const STALL_MS = 45_000;
/** Only the most recent photos are re-sent to the model on later turns; older ones are replaced by a note. */
const MAX_REPLAYED_IMAGES = 3;

export type TurnEvent =
  | { type: "delta"; text: string }
  | { type: "part"; part: MessagePart }
  | { type: "done"; id: string | null; text: string; parts: MessagePart[] }
  | { type: "error"; code: "busy" | "failed" };

const asBlocks = (c: Block[] | string): Block[] => (typeof c === "string" ? [{ type: "text", text: c }] : c);

/** Keeps what later turns need (words, tool calls, tool results) and drops reasoning blocks. */
function sanitize(turn: Param[]): Param[] {
  const out: Param[] = [];
  for (const m of turn) {
    const content: Block[] = [];
    for (const b of asBlocks(m.content)) {
      if (b.type === "text" && b.text.trim()) content.push({ type: "text", text: b.text });
      else if (b.type === "tool_use") content.push({ type: "tool_use", id: b.id, name: b.name, input: b.input });
      else if (b.type === "tool_result") content.push({ type: "tool_result", tool_use_id: b.tool_use_id, content: typeof b.content === "string" ? b.content : JSON.stringify(b.content ?? ""), is_error: b.is_error });
    }
    if (content.length) out.push({ role: m.role, content });
  }
  return out;
}

/** Rebuilds the API conversation from stored rows. */
export async function buildMessages(rows: Row[], userId: string): Promise<{ messages: Param[]; greeting: string | null; imageIds: string[] }> {
  const imageIds = rows.flatMap((r) => (r.role === "user" ? r.parts.filter((p) => p.type === "image").map((p) => (p as { fileId: string }).fileId) : []));
  const live = new Set(imageIds.slice(-MAX_REPLAYED_IMAGES));
  const loaded = new Map<string, { mime: string; data: string }>();
  await Promise.all(
    [...live].map(async (id) => {
      const img = await readImage(id, userId);
      if (img) loaded.set(id, { mime: img.mime, data: Buffer.from(img.bytes).toString("base64") });
    }),
  );

  const out: Param[] = [];
  let greeting: string | null = null;
  const push = (role: Param["role"], content: Block[]) => {
    const last = out[out.length - 1];
    if (last && last.role === role) (last.content as Block[]).push(...content);
    else out.push({ role, content: [...content] });
  };

  for (const r of rows) {
    if (r.role === "assistant") {
      // The API conversation must open with the user: an opening greeting is passed as context instead.
      if (!out.length) {
        if (r.text) greeting = greeting ? `${greeting} ${r.text}` : r.text;
        continue;
      }
      const trace = Array.isArray(r.apiTrace) ? (r.apiTrace as Param[]) : null;
      if (trace?.length) for (const m of trace) push(m.role, asBlocks(m.content));
      else if (r.text.trim()) push("assistant", [{ type: "text", text: r.text }]);
      continue;
    }
    const blocks: Block[] = [];
    for (const p of r.parts) {
      if (p.type !== "image") continue;
      const img = loaded.get(p.fileId);
      if (img) blocks.push({ type: "image", source: { type: "base64", media_type: img.mime as "image/jpeg" | "image/png" | "image/webp", data: img.data } });
      else blocks.push({ type: "text", text: "[The user sent a photo here earlier in the chat; it is no longer attached.]" });
    }
    blocks.push({ type: "text", text: r.text.trim() || "(photo)" });
    push("user", blocks);
  }
  // A turn that was cut off can leave dangling tool calls: answer them so the history stays valid.
  for (let i = 0; i < out.length; i++) {
    const m = out[i];
    if (m.role !== "assistant") continue;
    const calls = (m.content as Block[]).filter((b) => b.type === "tool_use") as Array<{ id: string }>;
    if (!calls.length) continue;
    const next = out[i + 1];
    const answered = new Set(next?.role === "user" ? (next.content as Block[]).filter((b) => b.type === "tool_result").map((b) => (b as { tool_use_id: string }).tool_use_id) : []);
    const missing = calls.filter((c) => !answered.has(c.id)).map((c): Block => ({ type: "tool_result", tool_use_id: c.id, content: "interrupted", is_error: true }));
    if (!missing.length) continue;
    if (next?.role === "user") (next.content as Block[]).unshift(...missing);
    else out.splice(i + 1, 0, { role: "user", content: missing });
  }
  return { messages: out, greeting, imageIds };
}

/**
 * One turn of Fahim: reads the stored conversation (whose last message is the user's),
 * streams his reply, runs his tools on the server on the user's behalf, and stores the result.
 */
export async function runTurn(opts: {
  viewer: ActiveViewer;
  locale: Locale;
  conversationId: string;
  mode: "chat" | "call";
  signal?: AbortSignal;
  emit: (e: TurnEvent) => void;
}): Promise<void> {
  const { viewer, locale, conversationId, emit } = opts;
  const t = getMessages(locale);
  const [rows, settings, models, places, bookings] = await Promise.all([loadHistory(conversationId), loadSettings(), loadModels(), loadPlaces(), listBookings(viewer.userId)]);
  const { messages, greeting, imageIds } = await buildMessages(rows, viewer.userId);
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    emit({ type: "error", code: "failed" });
    return;
  }

  const today = todayIso();
  // The system prompt and tool list are fixed for the whole turn.
  const system: Anthropic.Beta.Messages.BetaTextBlockParam[] = [
    { type: "text", text: buildPersona(models, places, settings), cache_control: { type: "ephemeral" } },
    { type: "text", text: buildContext({ viewer, locale, today, days: bookableDays(today, settings.calendar), models, places, settings, bookings, mode: opts.mode, greeting }) },
  ];
  const tools = toolSpecs(viewer);
  const ctx: ToolContext = { viewer, locale, conversationId, models, places, settings, imageIds };

  const turn: Param[] = [];
  const parts: MessagePart[] = [];
  let text = "";
  let failed: "busy" | "failed" | null = null;

  const say = (chunk: string) => {
    text += chunk;
    emit({ type: "delta", text: chunk });
  };

  const stalled = new AbortController();
  const signal = opts.signal ? AbortSignal.any([opts.signal, stalled.signal]) : stalled.signal;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  const alive = () => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => stalled.abort(), STALL_MS);
  };

  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      const stream = anthropic().beta.messages.stream(
        {
          model: env.fahimModel,
          max_tokens: 8000,
          thinking: { type: "adaptive" },
          output_config: { effort: env.fahimEffort },
          betas: [FALLBACK_BETA],
          fallbacks: "default",
          system,
          tools,
          messages: [...messages, ...turn],
        },
        { signal },
      );
      alive();
      stream.on("streamEvent", alive);
      let started = false;
      stream.on("text", (delta) => {
        if (!started && text && !/\s$/.test(text)) say("\n");
        started = true;
        say(delta);
      });
      const message = await stream.finalMessage();
      clearTimeout(watchdog);
      if (process.env.FAHIM_DEBUG) console.log("[fahim] step", step, message.stop_reason, message.model, JSON.stringify(message.usage));

      // Within the turn the assistant's content goes back exactly as received.
      turn.push({ role: "assistant", content: message.content as Block[] });

      if (message.stop_reason === "refusal") {
        turn.pop();
        if (!text.trim()) say(t.err);
        break;
      }
      if (message.stop_reason === "pause_turn") continue;
      if (message.stop_reason !== "tool_use") break;

      const calls = message.content.filter((b) => b.type === "tool_use");
      const results: Block[] = [];
      let stepShown = false;
      for (const call of calls) {
        const outcome = await runTool(call.name, call.input, ctx);
        for (const p of outcome.parts ?? []) {
          parts.push(p);
          emit({ type: "part", part: p });
          if (p.type === "step") stepShown = true;
        }
        results.push({ type: "tool_result", tool_use_id: call.id, content: JSON.stringify(outcome.result), is_error: outcome.isError || undefined });
      }
      turn.push({ role: "user", content: results });
      // A step card waits for the person's answer: one more short pass lets Fahim add a sentence, never another step.
      if (stepShown && step >= MAX_STEPS - 2) break;
    }
  } catch (err) {
    if (opts.signal?.aborted) {
      // The person closed the chat or stopped the reply: keep what was already said.
    } else if (stalled.signal.aborted) {
      failed = "busy";
      console.error("[fahim] the model went silent mid-reply; turn abandoned");
    } else if (err instanceof Anthropic.RateLimitError || err instanceof Anthropic.APIConnectionError || (err instanceof Anthropic.APIError && (err.status === 529 || err.status === 503))) {
      failed = "busy";
      console.error("[fahim] overloaded:", err.message);
    } else {
      failed = "failed";
      const hint = explainAnthropicError(err);
      if (hint) console.error(`[fahim] not configured: ${hint}`);
      else console.error("[fahim] turn failed:", err);
    }
  }

  clearTimeout(watchdog);

  const clean = text.trim();
  if (!clean && !parts.length) {
    emit({ type: "error", code: failed ?? "failed" });
    return;
  }
  const trace = sanitize(turn);
  // Never store a trace that ends on an unanswered tool call.
  while (trace.length && trace[trace.length - 1].role === "assistant" && (trace[trace.length - 1].content as Block[]).some((b) => b.type === "tool_use")) trace.pop();
  const id = await addMessage({ conversationId, role: "assistant", text: clean, parts, apiTrace: trace.length ? trace : undefined });
  emit({ type: "done", id, text: clean, parts });
}

/**
 * When the person opens the transfer screen themselves, Fahim writes the summary the staff will read:
 * French, 1 to 3 sentences, plus the department that fits best.
 */
export async function summarizeForStaff(conversationId: string, userId: string): Promise<{ department: "service" | "sales" | "assist" | "care" | null; summary: string } | null> {
  const rows = await loadHistory(conversationId, 30);
  const lines = rows
    .filter((r) => r.text.trim() || r.parts.some((p) => p.type === "image" || p.type === "step"))
    .map((r) => {
      const extra = r.parts.map((p) => (p.type === "image" ? "[photo]" : p.type === "step" ? `[étape ${p.step}: ${p.instruction}${p.answer ? ` → ${p.answer}` : ""}]` : "")).filter(Boolean).join(" ");
      return `${r.role === "user" ? "Client" : "Fahim"}: ${r.text.trim()} ${extra}`.trim();
    });
  if (!lines.some((l) => l.startsWith("Client"))) return null;
  void userId;
  // If the model cannot be reached, the staff still get the customer's own last words rather than nothing.
  const verbatim = () => {
    const said = lines.filter((l) => l.startsWith("Client: ")).slice(-3).map((l) => `« ${l.slice(8).trim().slice(0, 220)} »`);
    return { department: null, summary: `Derniers messages du client (non résumés) : ${said.join(" · ")}`.slice(0, 900) };
  };
  try {
    const res = await anthropic().messages.create({
      model: env.fahimModel,
      max_tokens: 2000,
      output_config: { effort: "low" },
      system:
        "Tu rédiges une note de transmission pour l'équipe d'Auto Nejma (distributeur BYD au Maroc) à partir d'une conversation entre un client et l'assistant Fahim. Réponds en français, sur exactement deux lignes :\nSERVICE: service | sales | assist | care\nRESUME: 1 à 3 phrases factuelles (demande du client, véhicule, ce qui a déjà été essayé ou convenu). N'invente rien.\nservice = après-vente, panne, pièces ; sales = prix, financement, essai, reprise ; assist = panne ou accident en cours ; care = réclamation ou autre.",
      messages: [{ role: "user", content: `Conversation :\n${lines.join("\n").slice(-6000)}` }],
    });
    const out = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const dept = /SERVICE\s*:\s*(service|sales|assist|care)/i.exec(out)?.[1]?.toLowerCase() as "service" | "sales" | "assist" | "care" | undefined;
    const summary = /RESUME\s*:\s*([\s\S]+)/i.exec(out)?.[1]?.trim();
    if (!summary) return verbatim();
    return { department: dept ?? null, summary: summary.slice(0, 900) };
  } catch (err) {
    console.error("[fahim] summary failed:", explainAnthropicError(err) ?? (err as Error).message);
    return verbatim();
  }
}
