import type { Metadata } from "next";
import { Geist } from "next/font/google";
import Link from "next/link";
import { appBaseUrl } from "@/lib/env";
import { FahimFace } from "@/components/brand/fahim-face";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = { metadataBase: new URL(appBaseUrl()), title: "404 · Fahim", robots: { index: false } };

/** Shown for any URL that matches no page. Language-neutral: French and Arabic side by side. */
export default function GlobalNotFound() {
  return (
    <html lang="fr" className={geist.variable}>
      <body>
        <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-5 px-6 text-center">
          <FahimFace className="size-20" mood="still" />
          <h1 className="text-2xl font-medium">Page introuvable</h1>
          <p className="text-stone" dir="rtl" lang="ar">
            هاد الصفحة ماكايناش
          </p>
          <Link href="/" className="inline-flex h-12 items-center rounded-full bg-ink px-6 font-medium text-paper">
            Fahim
          </Link>
        </main>
      </body>
    </html>
  );
}
