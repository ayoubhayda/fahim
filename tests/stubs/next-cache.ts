// Next's cache helpers are no-ops in tests: every read goes straight to the test database.
const noop = (): void => {};
export const cacheTag: (...tags: string[]) => void = noop;
export const cacheLife: (profile: unknown) => void = noop;
export const refresh: () => void = noop;
export const revalidateTag: (...args: unknown[]) => void = noop;
export const revalidatePath: (...args: unknown[]) => void = noop;
export const updateTag: (...args: unknown[]) => void = noop;
export const unstable_cache = <T extends (...args: never[]) => unknown>(fn: T) => fn;
