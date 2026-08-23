"use client";

import type { Metrics } from "@/lib/types";

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border border-[var(--color-line)] bg-white px-3 py-2.5">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-0.5 text-lg font-semibold ${warn ? "text-red-600" : ""}`}>{value}</div>
    </div>
  );
}

export default function MetricsPanel({ metrics }: { metrics: Metrics }) {
  return (
    <section aria-label="Measured signals">
      <h3 className="mb-3 text-sm font-semibold text-slate-700">Measured signals</h3>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        <Stat
          label="Characters"
          value={`${metrics.characters} / ${metrics.limit}`}
          warn={metrics.overLimit}
        />
        <Stat label="Words" value={String(metrics.words)} />
        <Stat
          label="Reading ease"
          value={`${metrics.readability} · ${metrics.readabilityLabel}`}
          warn={metrics.readability < 45}
        />
        <Stat label="Words / sentence" value={String(metrics.avgWordsPerSentence)} />
        <Stat label="Paragraphs" value={String(metrics.paragraphs)} />
        <Stat label="Hashtags" value={String(metrics.hashtags.length)} />
        <Stat label="Emoji" value={String(metrics.emojis)} />
        {/* A closing question counts as a soft ask, so report it as such rather
            than flagging "Missing" while the report credits it as a strength. */}
        <Stat
          label="Call to action"
          value={
            metrics.hasCallToAction
              ? "Explicit"
              : metrics.questions > 0
                ? "Question only"
                : "Missing"
          }
          warn={!metrics.hasCallToAction && metrics.questions === 0}
        />
      </div>

      {metrics.hashtags.length > 0 && (
        <p className="mt-3 text-sm text-slate-600">
          <span className="font-medium">Found:</span> {metrics.hashtags.join("  ")}
        </p>
      )}
    </section>
  );
}
