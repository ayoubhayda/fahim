import { Skeleton } from "@/components/ui/primitives";

/** Shown while a screen's personal data loads. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <Skeleton className="h-64 w-full !rounded-[1.75rem]" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 !rounded-[1.25rem]" />
        ))}
      </div>
      <Skeleton className="h-40 w-full !rounded-[1.5rem]" />
      <Skeleton className="h-40 w-full !rounded-[1.5rem]" />
    </div>
  );
}
