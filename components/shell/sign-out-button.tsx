"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { useI18n } from "@/components/i18n-provider";
import { signOut } from "@/lib/auth/actions";

export function SignOutButton() {
  const { t, locale } = useI18n();
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => signOut(locale))} className="inline-flex h-10 items-center gap-2 rounded-full border border-fog bg-paper px-3.5 text-sm font-medium hover:bg-snow disabled:opacity-50" data-testid="logout">
      <LogOut className="flip-rtl size-4" aria-hidden />
      {t.logout}
    </button>
  );
}
