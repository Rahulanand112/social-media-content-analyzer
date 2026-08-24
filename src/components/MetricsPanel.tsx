"use client";

import type { Metrics } from "@/lib/types";

function Stat({
  label,
  value,
  tone = "normal",
  delay,
}: {
  label: string;
  value: string;
  tone?: "normal" | "warn";
  delay: number;
}) {
  return (
    <div className="card card-hover rise px-3.5 py-3" style={{ "--d": `${delay}ms` } as React.CSSProperties}>
      <div
        className="text-[10.5px] font-semibold uppercase tracking-wider"
        style={{ color: "var(--text-faint)" }}
      >
        {label}
      </div>
      <div
        className="mt-1 text-lg font-semibold tabular-nums"
        style={{
          color: tone === "warn" ? "var(--danger)" : "var(--text)",
          fontFamily: "var(--font-mono)",
        }}
      >
        {value}
      </div>
    </div>
  );
}

export default function MetricsPanel({ metrics }: { metrics: Metrics }) {
  // A closing question is a soft ask, so it is reported as such rather than
  // flagged "Missing" while the report credits it as a strength elsewhere.
  const cta = metrics.hasCallToAction
    ? "Explicit"
    : metrics.questions > 0
      ? "Question"
      : "Missing";

  const stats = [
    { label: "Characters", value: `${metrics.characters}/${metrics.limit}`, warn: metrics.overLimit },
    { label: "Words", value: String(metrics.words) },
    { label: "Reading ease", value: `${metrics.readability}`, warn: metrics.readability < 45 },
    { label: "Words / sentence", value: String(metrics.avgWordsPerSentence) },
    { label: "Paragraphs", value: String(metrics.paragraphs) },
    { label: "Hashtags", value: String(metrics.hashtags.length) },
    { label: "Emoji", value: String(metrics.emojis) },
    { label: "Call to action", value: cta, warn: cta === "Missing" },
  ];

  return (
    <section aria-label="Measured signals">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold" style={{ color: "var(--text)" }}>
          Measured signals
        </h3>
        <span className="text-xs" style={{ color: "var(--text-faint)" }}>
          computed locally · {metrics.readabilityLabel}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {stats.map((s, i) => (
          <Stat
            key={s.label}
            label={s.label}
            value={s.value}
            tone={s.warn ? "warn" : "normal"}
            delay={i * 45}
          />
        ))}
      </div>

      {metrics.hashtags.length > 0 && (
        <p className="mt-3 text-sm" style={{ color: "var(--text-dim)" }}>
          <span className="font-medium">Found:</span>{" "}
          <span style={{ fontFamily: "var(--font-mono)" }}>{metrics.hashtags.join("  ")}</span>
        </p>
      )}
    </section>
  );
}
