// The site's dev server as `dev.test.ts` reaches it: started once before the test (`dev-server.serve.ts`), which first
// asks it for each of the site's PDFs and saves what it answers. A print typesets a whole book, seconds each.
import { join } from "node:path";

export const HOST = "127.0.0.1";
export const PORT = 4192;
export const ORIGIN = `http://${HOST}:${String(PORT)}`;

/** What the serving script prints once the PDFs are saved and the server is ready for the test. */
export const READY = "dev server ready";

export const OUT = join(import.meta.dirname, ".out", "dev-pdfs");

/** The PDFs asked for, by their paths from the site's root. */
export const PDFS = ["guides/authors/compmd-authors-guide.pdf", "guides/developers/compmd-developers-guide.pdf", "spec/compmd-spec-draft.pdf"];

/** How the dev server answered a PDF's request; its body is saved beside, at `file`. */
export interface PdfAnswer {
  status: number;
  contentType: string | null;
  file: string;
}

/** Where the answers are recorded, by the PDFs' paths. */
export const ANSWERS = join(OUT, "answers.json");
