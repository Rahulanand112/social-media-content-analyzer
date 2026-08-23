import { PLATFORMS, type Metrics, type Platform } from "./types";

/**
 * Deterministic signals computed locally. These run instantly, cost nothing,
 * and give the user a useful report even if the LLM call fails — and they get
 * passed to the model as grounding so it critiques the actual post rather than
 * guessing at its shape.
 */

const CTA_PATTERNS = [
  /\b(comment|share|repost|retweet|like|follow|subscribe|sign ?up|join|register)\b/i,
  /\b(download|read more|learn more|find out|check out|click|tap|swipe|dm me|link in bio)\b/i,
  /\b(what do you think|let me know|thoughts\?|agree\?|who else)\b/i,
];

const FILLER_WORDS = [
  "very", "really", "just", "actually", "basically", "literally", "quite",
  "simply", "definitely", "totally", "honestly", "obviously", "essentially",
];

// Rough but stable English syllable counter, used for Flesch Reading Ease.
function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return w.length ? 1 : 0;
  const cleaned = w
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "")
    .replace(/^y/, "");
  return (cleaned.match(/[aeiouy]{1,2}/g) || []).length || 1;
}

function readabilityLabel(score: number): string {
  if (score >= 80) return "Very easy";
  if (score >= 60) return "Easy";
  if (score >= 50) return "Fairly difficult";
  if (score >= 30) return "Difficult";
  return "Very difficult";
}

export function computeMetrics(text: string, platform: Platform): Metrics {
  const trimmed = text.trim();
  const words = trimmed.match(/\b[\w'-]+\b/g) || [];
  const sentences = trimmed.split(/[.!?]+(?:\s|$)/).filter((s) => s.trim().length > 0);
  const paragraphs = trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0);

  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const wordsPerSentence = sentences.length ? words.length / sentences.length : 0;
  const syllablesPerWord = words.length ? syllables / words.length : 0;

  // Flesch Reading Ease, clamped to the 0-100 range it is normally reported in.
  const rawReadability = 206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord;
  const readability = words.length ? Math.max(0, Math.min(100, rawReadability)) : 0;

  const hashtags = [...new Set(trimmed.match(/#[\p{L}\p{N}_]+/gu) || [])];
  const mentions = [...new Set(trimmed.match(/@[\p{L}\p{N}_.]+/gu) || [])];
  const links = (trimmed.match(/https?:\/\/\S+|www\.\S+/gi) || []).length;
  const emojis = (trimmed.match(/\p{Extended_Pictographic}/gu) || []).length;
  const questions = (trimmed.match(/\?/g) || []).length;

  const lowered = trimmed.toLowerCase();
  const fillerWords = FILLER_WORDS.filter((f) =>
    new RegExp(`\\b${f}\\b`, "i").test(lowered),
  );

  const limit = PLATFORMS.find((p) => p.id === platform)?.limit ?? 3000;

  return {
    characters: trimmed.length,
    words: words.length,
    sentences: sentences.length,
    paragraphs: paragraphs.length,
    avgWordsPerSentence: Number(wordsPerSentence.toFixed(1)),
    readability: Math.round(readability),
    readabilityLabel: readabilityLabel(readability),
    hashtags,
    mentions,
    links,
    emojis,
    questions,
    hasCallToAction: CTA_PATTERNS.some((re) => re.test(trimmed)),
    fillerWords,
    overLimit: trimmed.length > limit,
    limit,
  };
}
