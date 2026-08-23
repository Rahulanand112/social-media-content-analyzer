"use client";

import { useCallback, useState } from "react";
import AnalysisReport from "@/components/AnalysisReport";
import Dropzone from "@/components/Dropzone";
import { extractText } from "@/lib/extract";
import { PLATFORMS, type Analysis, type ExtractionResult, type Metrics, type Platform } from "@/lib/types";

type Stage = "idle" | "extracting" | "extracted" | "analysing" | "done";

interface Progress {
  fraction: number;
  label: string;
}

export default function Home() {
  const [stage, setStage] = useState<Stage>("idle");
  const [fileName, setFileName] = useState<string>("");
  const [progress, setProgress] = useState<Progress>({ fraction: 0, label: "" });
  const [extraction, setExtraction] = useState<ExtractionResult | null>(null);
  const [text, setText] = useState("");
  const [platform, setPlatform] = useState<Platform>("linkedin");
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [notice, setNotice] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  const busy = stage === "extracting" || stage === "analysing";

  const reset = useCallback(() => {
    setStage("idle");
    setFileName("");
    setProgress({ fraction: 0, label: "" });
    setExtraction(null);
    setText("");
    setAnalysis(null);
    setMetrics(null);
    setNotice(undefined);
    setError(null);
  }, []);

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    setAnalysis(null);
    setMetrics(null);
    setNotice(undefined);
    setFileName(file.name);
    setStage("extracting");
    setProgress({ fraction: 0, label: "Starting" });

    try {
      const result = await extractText(file, (fraction, label) =>
        setProgress({ fraction, label }),
      );
      setExtraction(result);
      setText(result.text);
      setStage("extracted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that file.");
      setStage("idle");
    }
  }, []);

  const handleAnalyse = useCallback(async () => {
    if (!text.trim()) {
      setError("There is no text to analyse.");
      return;
    }

    setError(null);
    setStage("analysing");

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, platform }),
      });

      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload?.error || `Analysis failed (${response.status}).`);
      }

      setAnalysis(payload.analysis);
      setMetrics(payload.metrics);
      setNotice(payload.notice);
      setStage("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed.");
      setStage("extracted");
    }
  }, [text, platform]);

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Social Media Content Analyzer
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
          Upload a PDF or a scanned image of a post. The text is extracted in your browser —
          PDFs through their text layer, images through OCR — then analysed for engagement.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3"
        >
          <p className="text-sm text-red-800">{error}</p>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="text-red-400 hover:text-red-700"
          >
            ✕
          </button>
        </div>
      )}

      {stage === "idle" && <Dropzone onFile={handleFile} disabled={false} />}

      {stage === "extracting" && (
        <div className="rounded-2xl border border-[var(--color-line)] bg-white p-6">
          <div className="flex items-center gap-3">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-[var(--color-accent)]" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{fileName}</p>
              <p className="text-xs text-slate-500">{progress.label || "Working"}</p>
            </div>
            <span className="text-sm font-semibold tabular-nums text-slate-600">
              {Math.round(progress.fraction * 100)}%
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-[var(--color-accent)] transition-[width] duration-300"
              style={{ width: `${Math.max(4, progress.fraction * 100)}%` }}
            />
          </div>
        </div>
      )}

      {(stage === "extracted" || stage === "analysing" || stage === "done") && extraction && (
        <div className="space-y-6">
          {/* File summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-line)] bg-white px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{fileName}</p>
              <p className="text-xs text-slate-500">
                {extraction.method === "ocr"
                  ? `OCR${extraction.confidence ? ` · ${Math.round(extraction.confidence)}% confidence` : ""}`
                  : `PDF text layer · ${extraction.pages} page${extraction.pages === 1 ? "" : "s"}`}
              </p>
            </div>
            <button
              type="button"
              onClick={reset}
              disabled={busy}
              className="rounded-lg border border-[var(--color-line)] px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Upload another
            </button>
          </div>

          {extraction.warnings.map((warning, i) => (
            <div
              key={i}
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
            >
              {warning}
            </div>
          ))}

          {/* Editable extracted text */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="extracted" className="text-sm font-semibold text-slate-700">
                Extracted text
              </label>
              <span className="text-xs text-slate-500">{text.length} characters</span>
            </div>
            <textarea
              id="extracted"
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={busy}
              rows={10}
              spellCheck={false}
              placeholder="Extracted text appears here. You can correct OCR mistakes before analysing."
              className="w-full resize-y rounded-xl border border-[var(--color-line)] bg-white p-4 font-mono text-sm leading-relaxed outline-none focus:border-[var(--color-accent)] focus:ring-2 focus:ring-indigo-100 disabled:bg-[var(--color-muted)]"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Edit freely — OCR is not perfect, and the analysis runs on whatever is in this box.
            </p>
          </section>

          {/* Controls */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="sm:w-56">
              <label htmlFor="platform" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Target platform
              </label>
              <select
                id="platform"
                value={platform}
                onChange={(e) => setPlatform(e.target.value as Platform)}
                disabled={busy}
                className="w-full rounded-xl border border-[var(--color-line)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--color-accent)] disabled:opacity-60"
              >
                {PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleAnalyse}
              disabled={busy || !text.trim()}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {stage === "analysing" && (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              )}
              {stage === "analysing"
                ? "Analysing…"
                : analysis
                  ? "Re-analyse"
                  : "Analyse engagement"}
            </button>
          </div>

          {stage === "analysing" && (
            <div className="space-y-3" aria-live="polite">
              <div className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
              <div className="h-20 animate-pulse rounded-2xl bg-slate-200/50" />
              <div className="h-20 animate-pulse rounded-2xl bg-slate-200/40" />
            </div>
          )}

          {stage === "done" && analysis && metrics && (
            <AnalysisReport analysis={analysis} metrics={metrics} notice={notice} />
          )}
        </div>
      )}

      <footer className="mt-12 border-t border-[var(--color-line)] pt-5 text-xs text-slate-500">
        Text extraction runs entirely in your browser — files are never uploaded. Only the
        extracted text is sent to the server for analysis.
      </footer>
    </main>
  );
}
