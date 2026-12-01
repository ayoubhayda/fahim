import { Skeleton } from "@/components/ui/primitives";

export default function Loading() {
  return (
    <div className="flex h-dvh flex-col bg-snow" aria-busy="true">
      <div className="border-b border-fog/70">
        <div className="mx-auto flex h-16 w-full max-w-3xl xl:max-w-4xl min-[112.5rem]:max-w-5xl items-center gap-3 px-3 lg:px-6">
          <Skeleton className="size-10 !rounded-full" />
          <Skeleton className="h-4 w-24 !rounded-full" />
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-3xl xl:max-w-4xl min-[112.5rem]:max-w-5xl flex-1 flex-col gap-3 px-3 py-4 lg:px-6">
        <Skeleton className="h-24 w-4/5 !rounded-3xl" />
        <Skeleton className="h-12 w-2/5 self-end !rounded-3xl" />
        <Skeleton className="h-20 w-3/4 !rounded-3xl" />
      </div>
      <div className="mx-auto w-full max-w-3xl xl:max-w-4xl min-[112.5rem]:max-w-5xl px-3 pb-4 lg:px-6">
        <Skeleton className="h-12 w-full !rounded-full" />
      </div>
    </div>
  );
}
