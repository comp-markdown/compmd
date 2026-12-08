// The site's dev server, started once before its test, with the site's PDFs printed by it, and stopped after. In a Node
// process of its own: vitest runs a setup file in Vite's module runner, which lacks the `import.meta.resolve` CompMD's
// Vite plugin needs.
import { spawn } from "node:child_process";
import { join } from "node:path";
import { READY } from "./dev-server.ts";

export default async function setup(): Promise<() => Promise<void>> {
  const server = spawn(process.execPath, [join(import.meta.dirname, "dev-server.serve.ts")], { stdio: ["ignore", "pipe", "inherit"] });
  const exited = new Promise<void>((done) => server.once("exit", () => {
    done();
  }));
  await new Promise<void>((ready, failed) => {
    server.stdout.on("data", (chunk: Buffer) => {
      process.stdout.write(chunk);
      if (chunk.toString().includes(READY)) ready();
    });
    void exited.then(() => {
      failed(new Error("The dev server stopped before it was ready"));
    });
  });
  return async () => {
    server.kill("SIGTERM");
    await exited;
  };
}
