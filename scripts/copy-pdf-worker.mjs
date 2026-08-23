/**
 * pdf.js ships its parser as a separate web-worker bundle. It has to be served
 * as a static asset, so we copy it out of node_modules into /public at build
 * time. This keeps the worker version locked to the installed pdfjs-dist
 * version (a mismatch makes pdf.js refuse to load) and avoids a CDN dependency.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "node_modules/pdfjs-dist/build/pdf.worker.min.mjs");
const destDir = join(root, "public");
const dest = join(destDir, "pdf.worker.min.mjs");

mkdirSync(destDir, { recursive: true });
copyFileSync(src, dest);
console.log("[copy-pdf-worker] public/pdf.worker.min.mjs written");
