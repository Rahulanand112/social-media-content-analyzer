"use client";

import { useState } from "react";
import type { Analysis, Metrics, Suggestion } from "@/lib/types";
import MetricsPanel from "./MetricsPanel";
import ScoreRing from "./ScoreRing";

const SEVERITY: Record<Suggestion["severity"], { bg: string; fg: string; border: string }> = {
  high: { bg: "var(--danger-soft)", fg: "var(--danger)", border: "var(--danger-border)" },
  medium: { bg: "var(--warn-soft)", fg: "var(--warn)", border: "var(--warn-border)" },
  low: { bg: "var(--surface-2)", fg: "var(--text-dim)", border: "var(--border)" },
};

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      className="btn btn-ghost shrink-0"
      style={copied ? { color: "var(--ok)", borderColor: "var(--ok-border)" } : undefined}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          /* clipboard blocked — leave the label as it was */
        }
      }}
    >
      {copied ? (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m20 6-11 11-5-5" />
        </svg>
      ) : (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
      {copied ? "Copied" : label}
    </button>
  );
}

/** Flattens the whole report to plain text so it can be pasted into a doc. */
function reportToText(a: Analysis, m: Metrics): string {
  const lines = [
    `ENGAGEMENT SCORE: ${a.engagementScore}/100`,
    a.scoreRationale,
    "",
    `Tone: ${a.tone}`,
    `Audience: ${a.audience}`,
    "",
    "MEASURED SIGNALS",
    `- ${m.characters}/${m.limit} characters, ${m.words} words, ${m.paragraphs} paragraphs`,
    `- Reading ease ${m.readability}/100 (${m.readabilityLabel}), ${m.avgWordsPerSentence} words per sentence`,
    `- ${m.hashtags.length} hashtags, ${m.emojis} emoji, call to action: ${m.hasCallToAction ? "explicit" : m.questions > 0 ? "question only" : "missing"}`,
  ];

  if (a.strengths.length) {
    lines.push("", "WHAT ALREADY WORKS", ...a.strengths.map((s) => `- ${s}`));
  }
  if (a.suggestions.length) {
    lines.push(
      "",
      "SUGGESTED IMPROVEMENTS",
      ...a.suggestions.map((s, i) => `${i + 1}. [${s.severity}/${s.category}] ${s.title}\n   ${s.detail}`),
    );
  }
  if (a.suggestedHashtags.length) {
    lines.push("", "SUGGESTED HASHTAGS", a.suggestedHashtags.join(" "));
  }
  if (a.alternativeHooks.length) {
    lines.push("", "ALTERNATIVE OPENING LINES", ...a.alternativeHooks.map((h) => `- ${h}`));
  }
  if (a.rewrittenPost) {
    lines.push("", "IMPROVED VERSION", a.rewrittenPost);
  }

  return lines.join("\n");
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
  // Sections enter in reading order. The offset keeps each block a beat behind
  // the one above it so the eye follows down the page instead of being hit by
  // everything at once.
  let step = 0;
  const next = () => (step += 90);

  return (
    <div className="flex flex-col gap-7">
      {notice && (
        <div
          className="rise rounded-xl px-4 py-3 text-sm"
          style={{
            background: "var(--warn-soft)",
            border: "1px solid var(--warn-border)",
            color: "var(--text)",
            "--d": "0ms",
          } as React.CSSProperties}
        >
          {notice}
        </div>
      )}

      {/* Score */}
      <section
        className="card rise flex flex-col items-center gap-6 p-6 sm:flex-row sm:items-start"
        style={{ "--d": `${next()}ms`, boxShadow: "var(--shadow-md)" } as React.CSSProperties}
      >
        <ScoreRing score={analysis.engagementScore} />

        <div className="min-w-0 flex-1 text-center sm:text-left">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <h2 className="text-xl font-semibold tracking-tight">Engagement score</h2>
            <CopyButton text={reportToText(analysis, metrics)} label="Copy full report" />
          </div>

          <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--text-dim)" }}>
            {analysis.scoreRationale}
          </p>

          {!analysis.degraded && (
            <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
              <span className="chip">Tone · {analysis.tone}</span>
              <span className="chip">Audience · {analysis.audience}</span>
            </div>
          )}
        </div>
      </section>

      <div className="rise" style={{ "--d": `${next()}ms` } as React.CSSProperties}>
        <MetricsPanel metrics={metrics} />
      </div>

      {/* Strengths */}
      {analysis.strengths.length > 0 && (
        <section
          className="rise rounded-2xl p-5"
          style={{
            background: "var(--ok-soft)",
            border: "1px solid var(--ok-border)",
            "--d": `${next()}ms`,
          } as React.CSSProperties}
        >
          <h3 className="text-sm font-semibold" style={{ color: "var(--ok)" }}>
            What already works
          </h3>
          <ul className="mt-3 flex flex-col gap-2">
            {analysis.strengths.map((s, i) => (
              <li
                key={i}
                className="fade flex gap-2.5 text-sm"
                style={{ color: "var(--text)", "--d": `${step + i * 70}ms` } as React.CSSProperties}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--ok)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0" aria-hidden="true">
                  <path d="m20 6-11 11-5-5" />
                </svg>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Suggestions */}
      {analysis.suggestions.length > 0 && (
        <section>
          <h3
            className="rise mb-3 text-sm font-semibold"
            style={{ "--d": `${next()}ms` } as React.CSSProperties}
          >
            Suggested improvements{" "}
            <span style={{ color: "var(--text-faint)" }}>({analysis.suggestions.length})</span>
          </h3>

          <ol className="flex flex-col gap-3">
            {analysis.suggestions.map((s, i) => {
              const tone = SEVERITY[s.severity];
              return (
                <li
                  key={i}
                  className="card card-hover rise p-4"
                  style={{ "--d": `${step + i * 80}ms` } as React.CSSProperties}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider"
                      style={{ background: tone.bg, color: tone.fg, border: `1px solid ${tone.border}` }}
                    >
                      {s.severity}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10.5px] font-medium"
                      style={{ background: "var(--surface-2)", color: "var(--text-faint)", fontFamily: "var(--font-mono)" }}
                    >
                      {s.category}
                    </span>
                  </div>
                  <p className="mt-2.5 font-semibold">{s.title}</p>
                  <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--text-dim)" }}>
                    {s.detail}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* Hashtags */}
      {analysis.suggestedHashtags.length > 0 && (
        <section
          className="card rise p-5"
          style={{ "--d": `${next()}ms` } as React.CSSProperties}
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Suggested hashtags</h3>
            <CopyButton text={analysis.suggestedHashtags.join(" ")} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {analysis.suggestedHashtags.map((tag, i) => (
              <span
                key={tag}
                className="scale-in rounded-full px-3 py-1.5 text-sm font-medium"
                style={{
                  background: "var(--accent-soft)",
                  color: "var(--accent)",
                  fontFamily: "var(--font-mono)",
                  "--d": `${step + i * 60}ms`,
                } as React.CSSProperties}
              >
                {tag}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Hooks */}
      {analysis.alternativeHooks.length > 0 && (
        <section className="card rise p-5" style={{ "--d": `${next()}ms` } as React.CSSProperties}>
          <h3 className="text-sm font-semibold">Alternative opening lines</h3>
          <ul className="mt-3 flex flex-col gap-2">
            {analysis.alternativeHooks.map((hook, i) => (
              <li
                key={i}
                className="rise flex items-start justify-between gap-3 rounded-xl px-3.5 py-3"
                style={{ background: "var(--surface-2)", "--d": `${step + i * 70}ms` } as React.CSSProperties}
              >
                <span className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>
                  {hook}
                </span>
                <CopyButton text={hook} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Rewrite */}
      {analysis.rewrittenPost && (
        <section
          className="card rise p-5"
          style={{ "--d": `${next()}ms`, boxShadow: "var(--shadow-md)" } as React.CSSProperties}
        >
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">Improved version</h3>
            <CopyButton text={analysis.rewrittenPost} label="Copy post" />
          </div>
          <pre
            className="scroll-area mt-3 max-h-[28rem] overflow-auto whitespace-pre-wrap rounded-xl p-4 text-sm leading-relaxed"
            style={{
              background: "var(--surface-2)",
              color: "var(--text)",
              fontFamily: "var(--font-sans)",
              border: "1px solid var(--border)",
            }}
          >
            {analysis.rewrittenPost}
          </pre>
        </section>
      )}
    </div>
  );
}
