"use client";

import { useCallback, useState } from "react";
import AnalysisReport from "@/components/AnalysisReport";
import Dropzone from "@/components/Dropzone";
import ThemeToggle from "@/components/ThemeToggle";
import { extractText } from "@/lib/extract";
import {
  PLATFORMS,
  type Analysis,
  type ExtractionResult,
  type Metrics,
  type Platform,
} from "@/lib/types";

type Stage = "idle" | "extracting" | "extracted" | "analysing" | "done";

const FEATURES = [
  { title: "PDF parsing", detail: "Lines and paragraphs rebuilt from their position on the page" },
  { title: "OCR for scans", detail: "Tesseract runs in your browser with a confidence score" },
  { title: "Engagement report", detail: "Ranked fixes, hashtags, hooks and a full rewrite" },
];

export default function Home() {
  const [stage, setStage] = useState<Stage>("idle");
  const [fileName, setFileName] = useState("");
  const [progress, setProgress] = useState({ fraction: 0, label: "" });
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
      const result = await extractText(file, (fraction, label) => setProgress({ fraction, label }));
      setExtraction(result);
      setText(result.text);
      setStage("extracted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that file.");
      setStage("idle");
    }
  }, []);

  /** Loads the bundled example so a first-time visitor can try it immediately. */
  const handleSample = useCallback(async () => {
    try {
      const response = await fetch("/samples/sample-post-scan.png");
      if (!response.ok) throw new Error("Sample file is unavailable.");
      const blob = await response.blob();
      await handleFile(new File([blob], "sample-post-scan.png", { type: "image/png" }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the sample.");
    }
  }, [handleFile]);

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

      if (!response.ok) throw new Error(payload?.error || `Analysis failed (${response.status}).`);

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
    <>
      <header
        className="sticky top-0 z-30 backdrop-blur-xl"
        style={{ borderBottom: "1px solid var(--border)", background: "color-mix(in srgb, var(--bg) 82%, transparent)" }}
      >
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span
              className="grid h-8 w-8 place-content-center rounded-lg"
              style={{ background: "var(--accent)", color: "var(--accent-on)" }}
              aria-hidden="true"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                <path d="M6 20v-7M12 20V5M18 20v-9" />
              </svg>
            </span>
            <span className="text-sm font-semibold tracking-tight">Content Analyzer</span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-10 sm:px-6 sm:pt-16">
        {/* Hero — shown until a file is loaded, so the tool takes over once you're working. */}
        {stage === "idle" && (
          <div className="mb-10 text-center">
            <span
              className="rise chip"
              style={{ "--d": "0ms", color: "var(--accent)", background: "var(--accent-soft)", borderColor: "transparent" } as React.CSSProperties}
            >
              PDF parsing · OCR · AI analysis
            </span>

            <h1
              className="rise mx-auto mt-5 max-w-2xl text-3xl font-bold leading-[1.1] tracking-tight sm:text-5xl"
              style={{ "--d": "80ms", textWrap: "balance" } as React.CSSProperties}
            >
              Find out why your post
              <br />
              isn&rsquo;t getting engagement
            </h1>

            <p
              className="rise mx-auto mt-5 max-w-xl text-base leading-relaxed sm:text-lg"
              style={{ "--d": "160ms", color: "var(--text-dim)" } as React.CSSProperties}
            >
              Upload a PDF or a screenshot of a social post. The text is extracted in your
              browser, then analysed for the things that actually drive engagement.
            </p>

            <div className="mt-10 grid gap-3 sm:grid-cols-3">
              {FEATURES.map((f, i) => (
                <div
                  key={f.title}
                  className="card card-hover rise p-4 text-left"
                  style={{ "--d": `${240 + i * 80}ms` } as React.CSSProperties}
                >
                  <p className="text-sm font-semibold">{f.title}</p>
                  <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--text-dim)" }}>
                    {f.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rise mb-6 flex items-start justify-between gap-3 rounded-xl px-4 py-3"
            style={{ background: "var(--danger-soft)", border: "1px solid var(--danger-border)" }}
          >
            <p className="text-sm" style={{ color: "var(--text)" }}>{error}</p>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="shrink-0 text-lg leading-none"
              style={{ color: "var(--danger)" }}
            >
              ×
            </button>
          </div>
        )}

        {stage === "idle" && (
          <div className="rise" style={{ "--d": "480ms" } as React.CSSProperties}>
            <Dropzone onFile={handleFile} onSample={handleSample} disabled={false} />
          </div>
        )}

        {stage === "extracting" && (
          <div className="card scale-in p-6" style={{ boxShadow: "var(--shadow-md)" }}>
            <div className="flex items-center gap-3">
              <span
                className="spin h-4 w-4 shrink-0 rounded-full"
                style={{ border: "2px solid var(--border-strong)", borderTopColor: "var(--accent)" }}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{fileName}</p>
                <p className="text-xs" style={{ color: "var(--text-faint)" }}>
                  {progress.label || "Working"}
                </p>
              </div>
              <span
                className="text-sm font-semibold tabular-nums"
                style={{ color: "var(--accent)", fontFamily: "var(--font-mono)" }}
              >
                {Math.round(progress.fraction * 100)}%
              </span>
            </div>

            <div
              className="mt-4 h-1.5 w-full overflow-hidden rounded-full"
              style={{ background: "var(--surface-3)" }}
            >
              <div
                className="shimmer relative h-full overflow-hidden rounded-full"
                style={{
                  width: `${Math.max(6, progress.fraction * 100)}%`,
                  background: "var(--accent)",
                  transition: "width .4s var(--ease-out)",
                }}
              />
            </div>
          </div>
        )}

        {(stage === "extracted" || stage === "analysing" || stage === "done") && extraction && (
          <div className="flex flex-col gap-6">
            {/* File summary */}
            <div className="card rise flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="grid h-9 w-9 shrink-0 place-content-center rounded-lg"
                  style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
                  aria-hidden="true"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path d="M14 2v6h6" />
                  </svg>
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{fileName}</p>
                  <p className="text-xs" style={{ color: "var(--text-faint)" }}>
                    {extraction.method === "ocr"
                      ? `OCR${extraction.confidence ? ` · ${Math.round(extraction.confidence)}% confidence` : ""}`
                      : `PDF text layer · ${extraction.pages} page${extraction.pages === 1 ? "" : "s"}`}
                  </p>
                </div>
              </div>
              <button type="button" onClick={reset} disabled={busy} className="btn btn-ghost">
                Upload another
              </button>
            </div>

            {extraction.warnings.map((warning, i) => (
              <div
                key={i}
                className="rise rounded-xl px-4 py-3 text-sm"
                style={{ background: "var(--warn-soft)", border: "1px solid var(--warn-border)", color: "var(--text)" }}
              >
                {warning}
              </div>
            ))}

            {/* Editable extracted text */}
            <section className="rise" style={{ "--d": "80ms" } as React.CSSProperties}>
              <div className="mb-2 flex items-center justify-between gap-3">
                <label htmlFor="extracted" className="text-sm font-semibold">
                  Extracted text
                </label>
                <span
                  className="text-xs tabular-nums"
                  style={{ color: "var(--text-faint)", fontFamily: "var(--font-mono)" }}
                >
                  {text.length} chars
                </span>
              </div>
              <textarea
                id="extracted"
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={busy}
                rows={10}
                spellCheck={false}
                placeholder="Extracted text appears here. Correct any OCR mistakes before analysing."
                className="field w-full resize-y p-4 text-sm leading-relaxed"
                style={{ fontFamily: "var(--font-mono)", background: busy ? "var(--surface-2)" : "var(--surface)" }}
              />
              <p className="mt-1.5 text-xs" style={{ color: "var(--text-faint)" }}>
                Edit freely — the analysis runs on whatever is in this box.
              </p>
            </section>

            {/* Controls */}
            <div className="rise flex flex-col gap-3 sm:flex-row sm:items-end" style={{ "--d": "140ms" } as React.CSSProperties}>
              <div className="sm:w-56">
                <label htmlFor="platform" className="mb-1.5 block text-sm font-semibold">
                  Target platform
                </label>
                <select
                  id="platform"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as Platform)}
                  disabled={busy}
                  className="field w-full px-3 py-2.5 text-sm"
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
                className="btn btn-primary flex-1"
              >
                {stage === "analysing" && (
                  <span
                    className="spin h-4 w-4 rounded-full"
                    style={{ border: "2px solid rgba(255,255,255,.35)", borderTopColor: "currentColor" }}
                  />
                )}
                {stage === "analysing" ? "Analysing…" : analysis ? "Re-analyse" : "Analyse engagement"}
              </button>
            </div>

            {stage === "analysing" && (
              <div className="flex flex-col gap-3" aria-live="polite">
                {[124, 88, 88, 64].map((h, i) => (
                  <div
                    key={i}
                    className="pulse-soft rounded-2xl"
                    style={{ height: h, background: "var(--surface-2)", animationDelay: `${i * 140}ms` }}
                  />
                ))}
              </div>
            )}

            {stage === "done" && analysis && metrics && (
              <AnalysisReport analysis={analysis} metrics={metrics} notice={notice} />
            )}
          </div>
        )}

        <footer
          className="mt-16 pt-6 text-center text-xs leading-relaxed"
          style={{ borderTop: "1px solid var(--border)", color: "var(--text-faint)" }}
        >
          Text extraction runs entirely in your browser — files are never uploaded. Only the
          extracted text is sent to the server for analysis.
        </footer>
      </main>
    </>
  );
}
