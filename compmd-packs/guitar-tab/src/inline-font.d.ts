// Vite's `?inline`: the build writes the file into the module as a base64 `data:` URL.
declare module "*.woff2?inline" {
  const dataUrl: string;
  export default dataUrl;
}
