// chord-symbol's ES bundle, which Node runs as it is (its `src`, the package's `main`, imports without file
// extensions), has the package's types.
declare module "chord-symbol/lib/chord-symbol-esm.js" {
  export * from "chord-symbol";
}
