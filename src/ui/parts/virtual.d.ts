declare module "virtual:photo-credits" {
  /** By item id. Made by vite.config.ts from public/photos/. */
  const credits: Record<string, import("./credits").Credit>;
  export default credits;
}
