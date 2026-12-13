// The conformance page, built once before its page test. In a Node process of its own: vitest runs a setup file in
// Vite's module runner, which lacks the `import.meta.resolve` CompMD's Vite plugin needs.
import { execFileSync } from "node:child_process";
import { join } from "node:path";

export default function setup(): void {
  execFileSync(process.execPath, [join(import.meta.dirname, "conformance.build.ts")], { stdio: "inherit" });
}
