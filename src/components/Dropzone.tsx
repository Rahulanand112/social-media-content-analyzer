"use client";

import { useCallback, useRef, useState } from "react";

interface Props {
  onFile: (file: File) => void;
  onSample: () => void;
  disabled: boolean;
}

export default function Dropzone({ onFile, onSample, disabled }: Props) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // Drag events fire on every descendant; a counter avoids flicker.
  const depth = useRef(0);

  const handleDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      depth.current = 0;
      setDragging(false);
      if (disabled) return;
      const file = event.dataTransfer.files?.[0];
      if (file) onFile(file);
    },
    [disabled, onFile],
  );

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragEnter={(e) => {
          e.preventDefault();
          depth.current += 1;
          if (!disabled) setDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          depth.current -= 1;
          if (depth.current <= 0) setDragging(false);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !disabled) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        aria-label="Upload a PDF or image"
        className="group relative flex cursor-pointer flex-col items-center justify-center gap-4 overflow-hidden rounded-2xl px-6 py-14 text-center sm:py-20"
        style={{
          border: `1.5px dashed ${dragging ? "var(--accent)" : "var(--border-strong)"}`,
          background: dragging ? "var(--accent-soft)" : "var(--surface)",
          boxShadow: dragging ? "0 0 0 4px var(--accent-soft)" : "var(--shadow-sm)",
          transform: dragging ? "scale(1.008)" : "none",
          transition: "all .28s var(--ease-out)",
          opacity: disabled ? 0.55 : 1,
        }}
      >
        <span
          className="grid place-content-center rounded-2xl transition-transform duration-300 group-hover:-translate-y-1"
          style={{
            width: 60,
            height: 60,
            background: dragging ? "var(--accent)" : "var(--surface-2)",
            color: dragging ? "var(--accent-on)" : "var(--accent)",
            transition: "all .28s var(--ease-out)",
          }}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <path d="m17 8-5-5-5 5" />
            <path d="M12 3v12" />
          </svg>
        </span>

        <div>
          <p className="text-base font-semibold sm:text-lg" style={{ color: "var(--text)" }}>
            {dragging ? "Drop to analyse" : "Drag a file here, or click to browse"}
          </p>
          <p className="mt-1.5 text-sm" style={{ color: "var(--text-faint)" }}>
            PDF or image · PNG, JPG, WebP, BMP · up to 15 MB
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,image/png,image/jpeg,image/webp,image/bmp"
          className="hidden"
          disabled={disabled}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFile(file);
            e.target.value = ""; // let the same file be picked twice
          }}
        />
      </div>

      {/* Reviewers rarely have a post PDF to hand — give them one click. */}
      <button
        type="button"
        onClick={onSample}
        disabled={disabled}
        className="btn btn-ghost self-center"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M13 2 3 14h8l-1 8 10-12h-8l1-8z" />
        </svg>
        No file handy? Try a sample post
      </button>
    </div>
  );
}
