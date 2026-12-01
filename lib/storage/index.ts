import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { files } from "@/lib/db/schema";
import { env } from "@/lib/env";

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
export type ImageMime = "image/jpeg" | "image/png" | "image/webp";

/** Trusts the bytes, not the browser's label. */
export function sniffImage(b: Uint8Array): ImageMime | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length > 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "image/webp";
  return null;
}

/**
 * Photos are kept in Postgres by default, which works everywhere with no extra service.
 * When BLOB_READ_WRITE_TOKEN is set they go to a private Vercel Blob store instead.
 * Either way they are only ever served through /api/files/[id], to their owner or to staff.
 */
export async function saveImage(userId: string, purpose: "chat" | "trade_in", bytes: Uint8Array): Promise<{ id: string; mime: ImageMime } | { error: "type" | "size" }> {
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return { error: "size" };
  const mime = sniffImage(bytes);
  if (!mime) return { error: "type" };
  const db = getDb();
  const id = crypto.randomUUID();

  if (env.blobToken) {
    try {
      const { put } = await import("@vercel/blob");
      const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
      const blob = await put(`fahim/${userId}/${id}.${ext}`, Buffer.from(bytes), { access: "private", contentType: mime, token: env.blobToken, addRandomSuffix: false });
      await db.insert(files).values({ id, userId, purpose, mime, size: bytes.length, storage: "blob", blobUrl: blob.pathname });
      return { id, mime };
    } catch (err) {
      console.error("[storage] blob upload failed, keeping the photo in Postgres:", (err as Error).message);
    }
  }
  await db.insert(files).values({ id, userId, purpose, mime, size: bytes.length, storage: "db", data: bytes });
  return { id, mime };
}

export type StoredImage = { id: string; userId: string; mime: string; bytes: Uint8Array };

/** Reads a photo. Pass `ownerId` to restrict to one person's files. */
export async function readImage(id: string, ownerId?: string): Promise<StoredImage | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const rows = await getDb()
    .select()
    .from(files)
    .where(ownerId ? and(eq(files.id, id), eq(files.userId, ownerId)) : eq(files.id, id))
    .limit(1);
  const f = rows[0];
  if (!f) return null;
  if (f.storage === "db" && f.data) return { id: f.id, userId: f.userId, mime: f.mime, bytes: new Uint8Array(f.data) };
  if (f.storage === "blob" && f.blobUrl && env.blobToken) {
    const { get } = await import("@vercel/blob");
    const res = await get(f.blobUrl, { access: "private", token: env.blobToken });
    if (!res || !res.stream) return null;
    const bytes = new Uint8Array(await new Response(res.stream).arrayBuffer());
    return { id: f.id, userId: f.userId, mime: f.mime, bytes };
  }
  return null;
}

/** Which of these ids are photos of this person. */
export async function ownedImageIds(userId: string, ids: string[]): Promise<string[]> {
  const valid = ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (!valid.length) return [];
  const rows = await getDb().select({ id: files.id }).from(files).where(eq(files.userId, userId));
  const mine = new Set(rows.map((r) => r.id));
  return valid.filter((id) => mine.has(id));
}
