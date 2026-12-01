"use client";

/**
 * Photos are resized in the browser before upload: at most 1568 px on the long side, JPEG.
 * That is the size the AI reads best, and it keeps uploads small on mobile data.
 */
export async function compressImage(file: File | Blob, maxSide = 1568, quality = 0.82): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) throw new Error("unreadable image");
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("encode failed");
  return blob;
}

/** Resizes and uploads a photo; returns its id. */
export async function uploadPhoto(file: File | Blob, purpose: "chat" | "trade_in"): Promise<string> {
  const blob = await compressImage(file);
  const res = await fetch(`/api/files?purpose=${purpose}`, { method: "POST", headers: { "content-type": "image/jpeg" }, body: blob });
  if (!res.ok) throw new Error(`upload failed (${res.status})`);
  const json = (await res.json()) as { id: string };
  return json.id;
}

/** A message the app hands to the chat screen (e.g. "Discuss with Fahim"). Kept in the tab only, never in the URL. */
export type PendingChat = { text: string; imageIds?: string[] };
const KEY = "fahim:pending";

export function queueForFahim(message: PendingChat) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(message));
  } catch {
    // Private mode: the chat simply opens empty.
  }
}

export function takeQueued(): PendingChat | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const v = JSON.parse(raw) as PendingChat;
    return typeof v?.text === "string" ? v : null;
  } catch {
    return null;
  }
}
