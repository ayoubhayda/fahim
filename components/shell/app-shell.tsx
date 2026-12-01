"use client";

import { CalendarDays, CarFront, House, MapPin, UserRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { FahimFace } from "@/components/brand/fahim-face";
import { useI18n } from "@/components/i18n-provider";
import { cn } from "@/lib/cn";
import { LocaleSwitch } from "./locale-switch";

function useSection() {
  const pathname = usePathname();
  return pathname.split("/")[2] ?? "";
}

export function BrandLockup({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-3", className)} dir="ltr">
      <Image src="/brand/byd.png" alt="BYD" width={400} height={88} className="h-[1.125rem] w-auto" priority />
      <span className="h-4 w-px bg-fog" aria-hidden />
      <Image src="/brand/auto-nejma.png" alt="Auto Nejma" width={400} height={73} className="h-4 w-auto" priority />
    </div>
  );
}

/** Phone: top bar + bottom tabs with Fahim in the middle. Desktop: a side rail. */
export function AppShell({ children }: { children: ReactNode }) {
  const { t, href } = useI18n();
  const section = useSection();
  const tabs = [
    { key: "", label: t.n1, icon: House, path: "/" },
    { key: "cars", label: t.n2, icon: CarFront, path: "/cars" },
    { key: "fahim", label: t.n3, icon: null, path: "/fahim" },
    { key: "bookings", label: t.n4, icon: CalendarDays, path: "/bookings" },
    { key: "map", label: t.n5, icon: MapPin, path: "/map" },
  ];
  const chat = section === "fahim";

  return (
    <div className="min-h-dvh lg:ps-64">
      {/* Side rail (desktop) */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col border-e border-fog bg-paper px-4 py-6 lg:flex">
        <Link href={href("/")} className="flex items-center gap-3 rounded-2xl px-2 py-1">
          <span className="flex size-11 items-center justify-center rounded-full bg-ink text-paper">
            <FahimFace className="size-7" />
          </span>
          <span className="text-xl font-medium">{t.appName}</span>
        </Link>
        <nav className="mt-8 flex flex-col gap-1" aria-label={t.appName}>
          {[...tabs, { key: "profile", label: t.profileNav, icon: UserRound, path: "/profile" }].map((tab) => {
            const active = section === tab.key;
            return (
              <Link
                key={tab.key}
                href={href(tab.path)}
                aria-current={active ? "page" : undefined}
                className={cn("flex h-12 items-center gap-3 rounded-full px-4 text-[0.9375rem] font-medium transition-colors", active ? "bg-ink text-paper" : "text-graphite hover:bg-mist")}
              >
                {tab.icon ? <tab.icon className="size-5" aria-hidden /> : <FahimFace className="size-5" mood="still" />}
                {tab.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex flex-col gap-5">
          <LocaleSwitch variant="pills" />
          <BrandLockup className="justify-center opacity-80" />
        </div>
      </aside>

      {/* Top bar (phone and tablet) */}
      <header className={cn("sticky top-0 z-30 border-b border-fog/70 bg-snow/90 backdrop-blur-md lg:hidden", chat && "hidden")}>
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4 pt-safe">
          <BrandLockup />
          <div className="flex items-center gap-2">
            <LocaleSwitch />
            <Link href={href("/profile")} aria-label={t.profileNav} aria-current={section === "profile" ? "page" : undefined} className={cn("inline-flex size-10 items-center justify-center rounded-full border", section === "profile" ? "border-ink bg-ink text-paper" : "border-fog bg-paper")}>
              <UserRound className="size-5" aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <main id="main" className={chat ? "" : "mx-auto w-full max-w-3xl px-4 pb-32 pt-4 lg:max-w-5xl lg:px-10 lg:pb-16 lg:pt-10"}>
        {children}
      </main>

      {/* Bottom tabs (phone and tablet) */}
      <nav className={cn("fixed inset-x-0 bottom-0 z-30 border-t border-fog bg-paper/95 backdrop-blur-md pb-safe lg:hidden", chat && "hidden")} aria-label={t.appName}>
        <ul className="mx-auto grid h-16 max-w-3xl grid-cols-5 items-stretch px-2">
          {tabs.map((tab) => {
            const active = section === tab.key;
            if (!tab.icon) {
              return (
                <li key={tab.key} className="flex items-start justify-center">
                  <Link href={href(tab.path)} aria-label={tab.label} className="-mt-5 flex flex-col items-center gap-0.5">
                    <span className="flex size-[3.75rem] items-center justify-center rounded-full bg-ink text-paper shadow-float ring-4 ring-snow transition-transform active:scale-95">
                      <FahimFace className="size-9" />
                    </span>
                    <span className="text-[0.6875rem] font-medium leading-none">{tab.label}</span>
                  </Link>
                </li>
              );
            }
            return (
              <li key={tab.key} className="flex">
                <Link href={href(tab.path)} aria-current={active ? "page" : undefined} className={cn("flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-[0.6875rem] font-medium leading-none transition-colors", active ? "text-ink" : "text-ash hover:text-graphite")}>
                  <tab.icon className="size-[1.375rem]" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                  {tab.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
