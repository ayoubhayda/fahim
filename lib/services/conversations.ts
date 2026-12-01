import "server-only";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { conversations, messages, type MessagePart, type MessageRole } from "@/lib/db/schema";
import type { Locale } from "@/lib/i18n/config";

export type ChatMessage = { id: string; role: MessageRole; text: string; parts: MessagePart[]; via: string; createdAt: string };

/** The person's current conversation (created on first use). */
export async function activeConversation(userId: string, locale: Locale, create = true): Promise<string | null> {
  const db = getDb();
  const rows = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(and(eq(conversations.userId, userId), isNull(conversations.archivedAt)))
    .orderBy(desc(conversations.startedAt))
    .limit(1);
  if (rows[0]) return rows[0].id;
  if (!create) return null;
  const [row] = await db.insert(conversations).values({ userId, locale }).returning({ id: conversations.id });
  return row.id;
}

/** "New chat": the old conversation leaves the screen but stays on record for the staff trail. */
export async function archiveConversations(userId: string): Promise<void> {
  await getDb()
    .update(conversations)
    .set({ archivedAt: new Date() })
    .where(and(eq(conversations.userId, userId), isNull(conversations.archivedAt)));
}

export async function listMessages(conversationId: string, limit = 200): Promise<ChatMessage[]> {
  const rows = await getDb()
    .select({ id: messages.id, role: messages.role, text: messages.text, parts: messages.parts, via: messages.via, createdAt: messages.createdAt })
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(desc(messages.createdAt))
    .limit(limit);
  return rows.reverse().map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
}

/** Rows as stored, oldest first, for rebuilding the model's context. */
export async function loadHistory(conversationId: string, limit = 60) {
  const rows = await getDb().select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(desc(messages.createdAt)).limit(limit);
  return rows.reverse();
}

export async function addMessage(input: {
  conversationId: string;
  role: MessageRole;
  text: string;
  parts?: MessagePart[];
  apiTrace?: unknown[];
  via?: "text" | "voice" | "action" | "onboarding";
}): Promise<string> {
  const db = getDb();
  const [row] = await db
    .insert(messages)
    .values({ conversationId: input.conversationId, role: input.role, text: input.text, parts: input.parts ?? [], apiTrace: input.apiTrace, via: input.via ?? "text" })
    .returning({ id: messages.id });
  await db.update(conversations).set({ lastMessageAt: new Date() }).where(eq(conversations.id, input.conversationId));
  return row.id;
}

/** Marks a troubleshooting step card as answered, so it cannot be answered twice. */
export async function answerStep(userId: string, conversationId: string, stepId: string, answer: "fixed" | "not_fixed" | "photo"): Promise<boolean> {
  const db = getDb();
  const owned = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
    .limit(1);
  if (!owned.length) return false;
  const rows = await db.select({ id: messages.id, parts: messages.parts }).from(messages).where(eq(messages.conversationId, conversationId)).orderBy(asc(messages.createdAt));
  for (const r of rows) {
    const i = r.parts.findIndex((p) => p.type === "step" && p.id === stepId);
    if (i === -1) continue;
    const part = r.parts[i];
    if (part.type !== "step" || part.answer) return false;
    const parts = [...r.parts];
    parts[i] = { ...part, answer };
    await db.update(messages).set({ parts }).where(eq(messages.id, r.id));
    return true;
  }
  return false;
}
