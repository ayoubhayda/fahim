import Image from "next/image";
import { cn } from "@/lib/cn";

/**
 * Side-profile silhouettes by body type: the fallback for a model that has no photo.
 * Every model in the catalogue has an official photo (`imageUrl`, files in public/cars).
 */
const SHAPES: Record<string, string> = {
  // viewBox 0 0 240 90, ground at y = 74, wheels at x = 58 and 182
  hatch: "M14 66c-3 0-6-2-6-6v-9c0-5 3-9 8-10l22-5c10-12 26-20 48-21h44c20 0 36 6 52 18l30 6c12 2 20 9 20 20v1c0 4-3 6-6 6h-18a22 22 0 0 0-44 0H80a22 22 0 0 0-44 0Z",
  sedan: "M10 66c-3 0-5-2-5-5v-7c0-6 4-10 10-11l34-5c14-11 30-18 52-19h34c22 0 40 7 56 19l28 4c10 2 16 8 16 17v2c0 3-2 5-5 5h-20a22 22 0 0 0-44 0H78a22 22 0 0 0-44 0Z",
  suv: "M12 66c-4 0-6-2-6-6V46c0-6 4-10 10-11l16-3c9-12 24-19 44-20h70c18 0 32 6 46 18l26 5c11 2 16 8 16 18v8c0 3-2 5-6 5h-20a22 22 0 0 0-44 0H80a22 22 0 0 0-44 0Z",
  coupe: "M12 66c-4 0-6-2-6-6V48c0-6 4-10 10-11l20-4c12-12 28-19 50-20h44c24 0 44 8 62 21l26 5c10 2 16 8 16 17v5c0 3-2 5-6 5h-20a22 22 0 0 0-44 0H80a22 22 0 0 0-44 0Z",
  suvxl: "M10 66c-4 0-6-2-6-6V42c0-6 4-10 10-11l12-2c8-12 22-19 42-20h92c16 0 30 6 42 18l22 5c10 2 14 8 14 17v12c0 3-2 5-6 5h-24a22 22 0 0 0-44 0H78a22 22 0 0 0-44 0Z",
};
const WINDOWS: Record<string, string> = {
  hatch: "M50 37c9-9 21-15 36-16h26v18H46Zm70-16h14c14 0 27 5 38 14l4 4h-56Z",
  sedan: "M60 38c11-8 24-13 41-14h13v16H56Zm62-14h13c17 0 31 5 44 14l3 2h-60Z",
  suv: "M44 33c8-9 19-14 33-15h33v18H40Zm74-15h28c13 0 24 4 35 13l6 5h-69Z",
  coupe: "M50 35c10-9 22-14 37-15h23v17H46Zm68-15h12c18 0 34 6 49 16l2 1h-63Z",
  suvxl: "M38 30c7-9 17-14 31-15h41v18H34Zm80-15h44c12 0 22 4 32 13l6 5h-82Z",
};

export function CarShape({ shape, className, tone = "ink" }: { shape: string; className?: string; tone?: "ink" | "paper" }) {
  const key = shape in SHAPES ? shape : "suv";
  const body = tone === "paper" ? "fill-paper" : "fill-ink";
  const glass = tone === "paper" ? "fill-ink/70" : "fill-paper/85";
  const hub = tone === "paper" ? "fill-ink" : "fill-paper";
  return (
    <svg viewBox="0 0 240 92" className={cn("flip-rtl", className)} aria-hidden>
      <ellipse cx="120" cy="86" rx="104" ry="3.5" className="fill-ink/10" />
      <path d={SHAPES[key]} className={body} />
      <path d={WINDOWS[key]} className={glass} />
      {[58, 182].map((x) => (
        <g key={x}>
          <circle cx={x} cy="66" r="18" className={body} />
          <circle cx={x} cy="66" r="9.5" className={hub} />
          <circle cx={x} cy="66" r="3" className={body} />
        </g>
      ))}
    </svg>
  );
}

/**
 * A model's picture: the official photo when there is one, otherwise the silhouette.
 * Photos are transparent cut-outs on a 2:1 canvas with the wheels on a common line, so give the box
 * a 2:1 size (or just a width: the height follows) and nothing is ever cropped.
 */
export function CarVisual({ shape, imageUrl, name, className, tone, sizes = "(min-width: 1024px) 420px, 92vw", priority }: { shape: string; imageUrl?: string | null; name: string; className?: string; tone?: "ink" | "paper"; sizes?: string; priority?: boolean }) {
  if (imageUrl) {
    return (
      <span className={cn("relative block aspect-[2/1]", className)}>
        {/* Our own files go through the image optimiser; a photo hosted elsewhere is shown as it is. */}
        <Image src={imageUrl} alt={`BYD ${name}`} fill sizes={sizes} className="object-contain" unoptimized={!imageUrl.startsWith("/")} priority={priority} />
      </span>
    );
  }
  return <CarShape shape={shape} className={className} tone={tone} />;
}
