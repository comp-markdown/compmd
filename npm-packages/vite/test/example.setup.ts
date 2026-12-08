// The example app, built once before the tests. In a Node process of its own: vitest runs a setup file in Vite's module
// runner, which lacks the `import.meta.resolve` the plugin needs.
import { execFileSync } from "node:child_process";
import { join } from "node:path";

export default function setup(): void {
  execFileSync(process.execPath, [join(import.meta.dirname, "example.build.ts")], { stdio: "inherit" });
}
