import type { ExtractionResult } from "@/lib/types";

/**
 * pdf.js exposes text as a flat list of positioned runs, not as lines. Naively
 * joining them destroys the layout the assignment asks us to preserve, so we
 * re-assemble lines from the text matrix: runs sharing a baseline (within a
 * tolerance) belong to the same line, and a vertical gap larger than the line
 * height means a paragraph break.
 */

/** The subset of pdf.js's TextItem we rely on. */
interface PositionedRun {
  str: string;
  transform: number[];
  height: number;
}

/** Lazily imported so pdf.js never ends up in the server bundle. */
async function getPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  // Version-locked worker copied into /public by scripts/copy-pdf-worker.mjs.
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfjs;
}

interface Line {
  y: number;
  height: number;
  runs: { x: number; text: string }[];
}

function itemsToLines(items: PositionedRun[]): Line[] {
  const lines: Line[] = [];

  for (const item of items) {
    if (!item.str) continue;
    const x = item.transform[4];
    const y = item.transform[5];
    const height = item.height || 10;

    // Same baseline within half a line height -> same visual line.
    const tolerance = Math.max(height * 0.5, 2);
    const line = lines.find((l) => Math.abs(l.y - y) <= tolerance);

    if (line) {
      line.runs.push({ x, text: item.str });
      line.height = Math.max(line.height, height);
    } else {
      lines.push({ y, height, runs: [{ x, text: item.str }] });
    }
  }

  // PDF y-axis grows upward, so sort descending to read top-to-bottom.
  lines.sort((a, b) => b.y - a.y);
  for (const line of lines) line.runs.sort((a, b) => a.x - b.x);

  return lines;
}

/**
 * Leading varies wildly between documents, so a fixed multiple of the font
 * height produces false paragraph breaks in loosely-set PDFs.
 *
 * We instead derive the baseline from the page itself. Note that the *median*
 * gap is the wrong statistic: in a post with many blank lines, breaks can be
 * the majority, which drags the median up and hides every one of them. Single
 * line spacing is the smallest gap that recurs, so we take a low percentile and
 * flag anything meaningfully larger.
 */
function paragraphGapThreshold(lines: Line[]): number {
  const gaps = lines
    .slice(0, -1)
    .map((line, i) => line.y - lines[i + 1].y)
    .filter((gap) => gap > 0)
    .sort((a, b) => a - b);

  if (gaps.length < 3) return Number.POSITIVE_INFINITY;

  const baseline = gaps[Math.floor(gaps.length * 0.25)];
  return baseline * 1.4;
}

function linesToText(lines: Line[]): string {
  const out: string[] = [];
  const gapThreshold = paragraphGapThreshold(lines);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Join runs, inserting a space only where the PDF actually has a gap.
    const text = line.runs
      .map((run, idx) => {
        if (idx === 0) return run.text;
        const prev = line.runs[idx - 1];
        const needsSpace =
          !prev.text.endsWith(" ") && !run.text.startsWith(" ") && run.x - prev.x > 1;
        return (needsSpace ? " " : "") + run.text;
      })
      .join("")
      .replace(/\s+/g, " ")
      .trim();

    if (!text) continue;
    out.push(text);

    const next = lines[i + 1];
    if (next && line.y - next.y > gapThreshold) out.push("");
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export async function extractPdfText(
  file: File,
  onProgress?: (fraction: number, label: string) => void,
): Promise<ExtractionResult> {
  const pdfjs = await getPdfjs();
  const data = new Uint8Array(await file.arrayBuffer());

  const loadingTask = pdfjs.getDocument({ data });
  const doc = await loadingTask.promise;
  const warnings: string[] = [];
  const pageTexts: string[] = [];

  try {
    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      onProgress?.((pageNum - 1) / doc.numPages, `Reading page ${pageNum} of ${doc.numPages}`);
      const page = await doc.getPage(pageNum);
      const content = await page.getTextContent();
      // getTextContent() also returns marked-content markers, which have no `str`.
      const runs = content.items.flatMap<PositionedRun>((item) =>
        "str" in item ? [{ str: item.str, transform: item.transform, height: item.height }] : [],
      );
      pageTexts.push(linesToText(itemsToLines(runs)));
      page.cleanup();
    }
  } finally {
    await loadingTask.destroy();
  }

  const text = pageTexts.filter(Boolean).join("\n\n").trim();

  if (!text) {
    warnings.push(
      "This PDF has no selectable text layer — it is most likely a scan. Export the page as an image (PNG/JPG) and upload that so OCR can read it.",
    );
  }

  onProgress?.(1, "Done");
  return { text, method: "pdf-text-layer", pages: doc.numPages, warnings };
}
