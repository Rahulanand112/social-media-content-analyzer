export type Platform = "linkedin" | "twitter" | "instagram" | "facebook" | "generic";

export const PLATFORMS: { id: Platform; label: string; limit: number }[] = [
  { id: "generic", label: "Generic", limit: 3000 },
  { id: "linkedin", label: "LinkedIn", limit: 3000 },
  { id: "twitter", label: "X / Twitter", limit: 280 },
  { id: "instagram", label: "Instagram", limit: 2200 },
  { id: "facebook", label: "Facebook", limit: 63206 },
];

export function platformLabel(id: Platform): string {
  return PLATFORMS.find((p) => p.id === id)?.label ?? "this platform";
}

/** How the text was pulled out of the uploaded file. */
export type ExtractionMethod = "pdf-text-layer" | "ocr";

export interface ExtractionResult {
  text: string;
  method: ExtractionMethod;
  /** Pages for PDFs, always 1 for images. */
  pages: number;
  /** Mean OCR confidence 0-100. Undefined for PDF text-layer extraction. */
  confidence?: number;
  warnings: string[];
}

/** Deterministic, client-computable signals. No API key required. */
export interface Metrics {
  characters: number;
  words: number;
  sentences: number;
  paragraphs: number;
  avgWordsPerSentence: number;
  /** Flesch Reading Ease, 0-100. Higher is easier. */
  readability: number;
  readabilityLabel: string;
  hashtags: string[];
  mentions: string[];
  links: number;
  emojis: number;
  questions: number;
  hasCallToAction: boolean;
  /** Words that dilute a post: "very", "really", "just"... */
  fillerWords: string[];
  overLimit: boolean;
  limit: number;
}

export interface Suggestion {
  title: string;
  detail: string;
  severity: "high" | "medium" | "low";
  category: "hook" | "structure" | "cta" | "hashtags" | "tone" | "length" | "clarity";
}

export interface Analysis {
  engagementScore: number;
  scoreRationale: string;
  tone: string;
  audience: string;
  strengths: string[];
  suggestions: Suggestion[];
  suggestedHashtags: string[];
  rewrittenPost: string;
  alternativeHooks: string[];
  /** True when the report came from local heuristics because no API key was set. */
  degraded?: boolean;
}

export interface AnalyzeRequest {
  text: string;
  platform: Platform;
  metrics: Metrics;
}
