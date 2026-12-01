import { Skeleton } from "@/components/ui/primitives";

export default function Loading() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true">
      <Skeleton className="h-9 w-48 !rounded-full" />
      <Skeleton className="h-5 w-64 max-w-full !rounded-full" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-44 !rounded-[1.5rem]" />
        ))}
      </div>
    </div>
  );
}
