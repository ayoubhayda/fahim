"use client";

import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useI18n } from "@/components/i18n-provider";

/** Bottom sheet on phones, centred dialog on larger screens. */
export function Sheet({ open, onOpenChange, title, description, children, className }: { open: boolean; onOpenChange: (open: boolean) => void; title: ReactNode; description?: ReactNode; children: ReactNode; className?: string }) {
  const { t } = useI18n();
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[2px] data-[state=open]:animate-fade" />
        <Dialog.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-[1.75rem] bg-paper shadow-sheet outline-none data-[state=open]:animate-sheet",
            "sm:inset-auto sm:start-1/2 sm:top-1/2 sm:max-h-[86dvh] sm:-translate-y-1/2 sm:rounded-[1.75rem] sm:data-[state=open]:animate-fade ltr:sm:-translate-x-1/2 rtl:sm:translate-x-1/2",
            className,
          )}
        >
          <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-fog sm:hidden" aria-hidden />
          <div className="flex items-start gap-3 px-5 pb-3 pt-4 sm:px-6 sm:pt-6">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-xl font-medium leading-snug">{title}</Dialog.Title>
              {description ? <Dialog.Description className="mt-1 text-sm text-stone">{description}</Dialog.Description> : null}
            </div>
            <Dialog.Close className="-me-2 -mt-1 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-stone hover:bg-mist hover:text-ink" aria-label={t.close}>
              <X className="size-5" aria-hidden />
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
