// A file imported as its text (`?raw`), as the build bundles it.
declare module "*.svg?raw" {
  const text: string;
  export default text;
}
