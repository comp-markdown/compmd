// pdf.js ships its parser's module without types: the pack only hands it to pdf.js, which runs it in the page.
declare module "pdfjs-dist/build/pdf.worker.min.mjs" {
  export const WorkerMessageHandler: unknown;
}
