import type { ExtractionResult } from "@/lib/types";

/**
 * OCR runs in the browser via tesseract.js (WASM). Keeping it client-side means
 * the image never leaves the user's machine and we avoid the payload/duration
 * limits of a serverless function — Tesseract on a large scan comfortably
 * outruns a 10s function timeout.
 */

/** Below this, OCR output is usually too garbled to analyse meaningfully. */
const LOW_CONFIDENCE_THRESHOLD = 60;

export async function extractImageText(
  file: File,
  onProgress?: (fraction: number, label: string) => void,
): Promise<ExtractionResult> {
  const { createWorker } = await import("tesseract.js");

  // All three assets are served from /public (see scripts/copy-ocr-assets.mjs)
  // rather than tesseract.js's default CDN, so OCR has no third-party runtime
  // dependency and cannot break because a CDN is blocked or rate-limited.
  const worker = await createWorker("eng", 1, {
    workerPath: "/tesseract/worker.min.js",
    corePath: "/tesseract",
    langPath: "/tesseract",
    gzip: true,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") {
        onProgress?.(m.progress, "Recognising text");
      } else if (m.status === "loading tesseract core" || m.status === "loading language traineddata") {
        onProgress?.(m.progress * 0.3, "Loading OCR engine");
      }
    },
  });

  try {
    const { data } = await worker.recognize(file);
    const warnings: string[] = [];
    const text = data.text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

    if (!text) {
      warnings.push("No text was found in this image. Try a higher-resolution or straighter scan.");
    } else if (data.confidence < LOW_CONFIDENCE_THRESHOLD) {
      warnings.push(
        `OCR confidence is low (${Math.round(data.confidence)}%). Check the extracted text for errors before trusting the analysis.`,
      );
    }

    return { text, method: "ocr", pages: 1, confidence: data.confidence, warnings };
  } finally {
    await worker.terminate();
  }
}
