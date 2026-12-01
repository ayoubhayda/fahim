import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import models from "../../data/models.json";

/** Width and height from a WebP header (lossy with alpha is stored as VP8X). */
function webpSize(file: string): { width: number; height: number; alpha: boolean } {
  const b = readFileSync(file);
  expect(b.toString("ascii", 0, 4)).toBe("RIFF");
  expect(b.toString("ascii", 8, 12)).toBe("WEBP");
  expect(b.toString("ascii", 12, 16)).toBe("VP8X");
  return { alpha: (b[20] & 0x10) !== 0, width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
}

describe("car photos", () => {
  it("every model in the catalogue has its own photo in public/cars", () => {
    for (const m of models) {
      expect(m.imageUrl, m.id).toBe(`/cars/${m.id}.webp`);
      const file = join(process.cwd(), "public", m.imageUrl);
      expect(existsSync(file), file).toBe(true);
      expect(statSync(file).size, m.id).toBeGreaterThan(10_000);
    }
  });

  it("photos are transparent cut-outs on the same 2:1 canvas, so no layout ever crops one", () => {
    for (const m of models) {
      const { width, height, alpha } = webpSize(join(process.cwd(), "public", m.imageUrl));
      expect(alpha, m.id).toBe(true);
      expect(width / height, m.id).toBe(2);
    }
  });
});
