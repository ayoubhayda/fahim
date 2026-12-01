"use client";

import { Headset, Keyboard, Mic } from "lucide-react";
import Link from "next/link";
import { FahimFace, Sparkle } from "@/components/brand/fahim-face";
import { HandoffTrigger } from "@/components/handoff/handoff-sheet";
import { useI18n } from "@/components/i18n-provider";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/** The black card that opens the app: greeting, Fahim, and the three ways to get help. */
export function Hero({ name, kind, className }: { name: string | null; kind: "owner" | "guest"; className?: string }) {
  const { t, f, href } = useI18n();
  return (
    <section className={cn("on-ink relative overflow-hidden rounded-[1.75rem] bg-ink p-5 text-paper sm:p-8 xl:p-10", className)}>
      <Sparkle className="pointer-events-none absolute -end-8 -top-8 size-40 text-paper/[0.05] lg:size-64 xl:-top-16 xl:size-80" />
      <div className="relative xl:grid xl:h-full xl:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] xl:items-end xl:gap-8">
      <div className="xl:flex xl:h-full xl:flex-col xl:justify-between xl:gap-10">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-normal leading-tight sm:text-4xl xl:text-[2.75rem] xl:leading-[1.1]">{f(t.hi, { n: name || t.guest })}</h1>
          <p className="mt-1 text-paper/65 xl:mt-2 xl:text-lg">{kind === "owner" ? t.subO : t.subG}</p>
        </div>
        <span className="mt-1 inline-flex h-7 shrink-0 items-center rounded-full border border-paper/20 px-3 text-xs font-medium text-paper/80 xl:absolute xl:end-0 xl:top-0 xl:mt-0">{kind === "owner" ? t.mOwner : t.mGuest}</span>
      </div>

      <div className="mt-6 flex items-center gap-4 lg:mt-8 xl:mt-0">
        <span className="flex size-16 shrink-0 animate-breathe items-center justify-center rounded-full bg-paper text-ink sm:size-20">
          <FahimFace className="size-11 sm:size-14" />
        </span>
        <div className="min-w-0">
          <p className="text-lg font-medium leading-snug">{t.fTitle}</p>
          <p className="mt-0.5 text-sm leading-snug text-paper/65">{t.fQuote}</p>
        </div>
      </div>
      </div>

      <div className="mt-6 flex flex-col gap-2.5 lg:max-w-xl xl:mt-0 xl:max-w-none">
        <Link href={href("/fahim?call=1")} className={buttonClass("inverse", "lg", "h-16 justify-start gap-3 ps-3 text-start text-base")}>
          <span className="flex size-10 items-center justify-center rounded-full bg-ink text-paper">
            <Mic className="size-5" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span>{t.talkBig}</span>
            <span className="truncate text-xs font-normal text-stone">{t.talkSub}</span>
          </span>
        </Link>
        <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-[auto_minmax(0,1fr)] xl:whitespace-nowrap">
          <Link href={href("/fahim")} className={buttonClass("inverse-ghost", "md")}>
            <Keyboard className="size-[1.125rem]" aria-hidden />
            {t.typeIt}
          </Link>
          <HandoffTrigger className={buttonClass("inverse-ghost", "md")}>
            <Headset className="size-[1.125rem]" aria-hidden />
            {t.humanBig}
          </HandoffTrigger>
        </div>
      </div>
      </div>
    </section>
  );
}
