"use client";

import { useState } from "react";
import type { Analysis, Metrics, Suggestion } from "@/lib/types";
import MetricsPanel from "./MetricsPanel";

const SEVERITY_STYLES: Record<Suggestion["severity"], string> = {
  high: "bg-red-50 text-red-700 border-red-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  low: "bg-slate-100 text-slate-600 border-slate-200",
};

function ScoreRing({ score }: { score: number }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const colour = score >= 70 ? "#16a34a" : score >= 45 ? "#d97706" : "#dc2626";

  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#e5e7eb" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={colour}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - score / 100)}
          style={{ transition: "stroke-dashoffset 700ms ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold leading-none" style={{ color: colour }}>
          {score}
        </span>
        <span className="mt-0.5 text-[10px] uppercase tracking-wide text-slate-500">/ 100</span>
      </div>
    </div>
  );
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          setCopied(false);
        }
      }}
      className="rounded-lg border border-[var(--color-line)] bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
    >
      {copied ? "Copied" : label}
    </button>
  );
}

export default function AnalysisReport({
  analysis,
  metrics,
  notice,
}: {
  analysis: Analysis;
  metrics: Metrics;
  notice?: string;
}) {
  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {notice}
        </div>
      )}

      {/* Score */}
      <section className="flex flex-col items-center gap-5 rounded-2xl border border-[var(--color-line)] bg-white p-5 sm:flex-row sm:items-start">
        <ScoreRing score={analysis.engagementScore} />
        <div className="min-w-0 text-center sm:text-left">
          <h2 className="text-lg font-semibold">Engagement score</h2>
          <p className="mt-1 text-sm text-slate-600">{analysis.scoreRationale}</p>
          {!analysis.degraded && (
            <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                Tone: {analysis.tone}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700">
                Audience: {analysis.audience}
              </span>
            </div>
          )}
        </div>
      </section>

      <MetricsPanel metrics={metrics} />

      {/* Strengths */}
      {analysis.strengths.length > 0 && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
          <h3 className="text-sm font-semibold text-emerald-900">What already works</h3>
          <ul className="mt-2.5 space-y-1.5">
            {analysis.strengths.map((s, i) => (
              <li key={i} className="flex gap-2 text-sm text-emerald-900">
                <span aria-hidden="true">✓</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Suggestions */}
      {analysis.suggestions.length > 0 && (
        <section>
          <h3 className="mb-3 text-sm font-semibold text-slate-700">
            Suggested improvements ({analysis.suggestions.length})
          </h3>
          <ol className="space-y-3">
            {analysis.suggestions.map((s, i) => (
              <li
                key={i}
                className="rounded-2xl border border-[var(--color-line)] bg-white p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide ${SEVERITY_STYLES[s.severity]}`}
                  >
                    {s.severity}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                    {s.category}
                  </span>
                </div>
                <p className="mt-2 font-semibold">{s.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{s.detail}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Hashtags */}
      {analysis.suggestedHashtags.length > 0 && (
        <section className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-700">Suggested hashtags</h3>
            <CopyButton text={analysis.suggestedHashtags.join(" ")} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {analysis.suggestedHashtags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-indigo-50 px-3 py-1 text-sm text-indigo-700"
              >
                {tag}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Alternative hooks */}
      {analysis.alternativeHooks.length > 0 && (
        <section className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-700">Alternative opening lines</h3>
          <ul className="mt-3 space-y-2">
            {analysis.alternativeHooks.map((hook, i) => (
              <li
                key={i}
                className="flex items-start justify-between gap-3 rounded-xl bg-[var(--color-muted)] px-3 py-2.5"
              >
                <span className="text-sm text-slate-700">{hook}</span>
                <CopyButton text={hook} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Rewrite */}
      {analysis.rewrittenPost && (
        <section className="rounded-2xl border border-[var(--color-line)] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-slate-700">Improved version</h3>
            <CopyButton text={analysis.rewrittenPost} label="Copy post" />
          </div>
          <pre className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap rounded-xl bg-[var(--color-muted)] p-4 font-sans text-sm leading-relaxed text-slate-800">
            {analysis.rewrittenPost}
          </pre>
        </section>
      )}
    </div>
  );
}
