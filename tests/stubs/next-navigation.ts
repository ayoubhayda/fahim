export const redirect = (url: string): never => {
  throw new Error(`redirect:${url}`);
};
export const notFound = (): never => {
  throw new Error("notFound");
};
