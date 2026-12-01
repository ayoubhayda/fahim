// There is no incoming request in a unit test.
export const headers = async () => new Headers();
export const cookies = async () => ({ get: () => undefined, getAll: () => [], has: () => false, set: () => {}, delete: () => {} });
