// Starts the site's dev server for its test, asks it for each of the site's PDFs and saves what it answers, then says
// it is ready and serves until it is stopped (`dev-server.setup.ts` runs this script in Node).
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createServer } from "vite";
import { ANSWERS, HOST, ORIGIN, OUT, PDFS, PORT, READY, type PdfAnswer } from "./dev-server.ts";

const root = join(import.meta.dirname, "..");

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const server = await createServer({ root, configFile: join(root, "vite.config.ts"), logLevel: "warn", server: { host: HOST, port: PORT, strictPort: true } });
await server.listen();
process.once("SIGTERM", () => void server.close().then(() => process.exit(0)));

const answers: Record<string, PdfAnswer> = {};
for (const path of PDFS) {
  const response = await fetch(`${ORIGIN}/${path}`);
  const file = join(OUT, path.replaceAll("/", "_"));
  await writeFile(file, Buffer.from(await response.arrayBuffer()));
  answers[path] = { status: response.status, contentType: response.headers.get("content-type"), file };
}
await writeFile(ANSWERS, JSON.stringify(answers));
console.log(READY);
