import { ArrowLeftRight, BatteryCharging, CalendarClock, CarFront, KeyRound, Landmark, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import type { Messages } from "@/lib/i18n";

type Action = { label: string; href: string; icon: LucideIcon; urgent?: boolean };

/** Four shortcuts under the hero. Owners and guests get different ones, as in the reference. */
export function QuickActions({ kind, t, base, className }: { kind: "owner" | "guest"; t: Messages; base: string; className?: string }) {
  const actions: Action[] =
    kind === "owner"
      ? [
          { label: t.qFault, href: `${base}/fahim?ask=fault`, icon: TriangleAlert, urgent: true },
          { label: t.qService, href: `${base}/bookings?type=service&first=1`, icon: CalendarClock },
          { label: t.qCharge, href: `${base}/map?filter=charge`, icon: BatteryCharging },
          { label: t.qSwap, href: "#trade", icon: ArrowLeftRight },
        ]
      : [
          { label: t.qCars, href: `${base}/cars`, icon: CarFront },
          { label: t.qTest, href: `${base}/bookings?type=test&first=1`, icon: KeyRound },
          { label: t.qFin, href: "#finance", icon: Landmark },
          { label: t.qSwap, href: "#trade", icon: ArrowLeftRight },
        ];
  return (
    <nav className={cn("grid grid-cols-2 gap-3 sm:grid-cols-4", className)} aria-label={t.n1}>
      {actions.map((a) => (
        <Link key={a.label} href={a.href} className="group flex min-h-[5.75rem] flex-col justify-between gap-3 rounded-[1.25rem] border border-fog bg-paper p-4 transition-colors hover:border-ash active:bg-snow">
          <span className={a.urgent ? "flex size-9 items-center justify-center rounded-full bg-signal-soft text-signal" : "flex size-9 items-center justify-center rounded-full bg-mist"}>
            <a.icon className="size-[1.125rem]" aria-hidden />
          </span>
          <span className="whitespace-nowrap text-[0.9375rem] font-medium leading-snug">{a.label}</span>
        </Link>
      ))}
    </nav>
  );
}
