"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The number counts up rather than appearing, so the eye is drawn to it and
 * the reader registers the scale. Both the sweep and the count share the same
 * duration and easing so they land together.
 */
const DURATION_MS = 1100;

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export default function ScoreRing({ score }: { score: number }) {
  const [shown, setShown] = useState(0);
  const frame = useRef<number>(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(score);
      return;
    }

    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / DURATION_MS);
      setShown(Math.round(easeOutCubic(t) * score));
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);

    return () => cancelAnimationFrame(frame.current);
  }, [score]);

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const colour = score >= 70 ? "var(--ok)" : score >= 45 ? "var(--warn)" : "var(--danger)";

  return (
    <div className="relative shrink-0" style={{ width: 124, height: 124 }}>
      <svg viewBox="0 0 104 104" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="52" cy="52" r={radius} fill="none" stroke="var(--ring-track)" strokeWidth="8" />
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="none"
          stroke={colour}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - shown / 100)}
          style={{ filter: `drop-shadow(0 0 6px ${colour}40)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="text-4xl font-bold leading-none tabular-nums"
          style={{ color: colour, fontFamily: "var(--font-mono)" }}
        >
          {shown}
        </span>
        <span
          className="mt-1 text-[10px] font-medium uppercase tracking-widest"
          style={{ color: "var(--text-faint)" }}
        >
          / 100
        </span>
      </div>
      <span className="sr-only">Engagement score {score} out of 100</span>
    </div>
  );
}
