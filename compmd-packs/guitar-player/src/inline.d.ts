// Vite's `?inline`: the build writes the file into the module as a base64 `data:` URL.
declare module "*.sf3?inline" {
  const dataUrl: string;
  export default dataUrl;
}
