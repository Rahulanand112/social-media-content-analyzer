/**
 * tesseract.js defaults to loading its worker and WASM core from a public CDN.
 * That is an uncontrolled third-party dependency at runtime: if the CDN is
 * blocked or rate-limited, OCR silently fails. We copy the assets out of
 * node_modules into /public at build time and point tesseract.js at them, so
 * the app serves its own OCR engine and the versions can never drift.
 *
 * Only the six `.wasm.js` cores tesseract.js actually requests are copied
 * (it picks one at runtime based on the browser's SIMD support).
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const destDir = join(root, "public/tesseract");
mkdirSync(destDir, { recursive: true });

const files = [
  ["node_modules/tesseract.js/dist/worker.min.js", "worker.min.js"],
  // English model. The "best_int" build is the one tesseract.js uses by default
  // — ~3 MB, and noticeably more accurate than the fast build on screenshots.
  ["node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz", "eng.traineddata.gz"],
  ...[
    "tesseract-core.wasm.js",
    "tesseract-core-simd.wasm.js",
    "tesseract-core-lstm.wasm.js",
    "tesseract-core-simd-lstm.wasm.js",
    "tesseract-core-relaxedsimd.wasm.js",
    "tesseract-core-relaxedsimd-lstm.wasm.js",
  ].map((name) => [`node_modules/tesseract.js-core/${name}`, name]),
];

for (const [from, to] of files) {
  copyFileSync(join(root, from), join(destDir, to));
}

console.log(`[copy-ocr-assets] ${files.length} files written to public/tesseract/`);
