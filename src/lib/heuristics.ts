import { platformLabel, type Analysis, type Metrics, type Platform, type Suggestion } from "./types";

/**
 * A rules-based analyser used as the fallback path when the model call fails or
 * no API key is configured. It is deliberately conservative — it only reports
 * what the metrics can actually prove — so the app degrades to something honest
 * instead of an error screen.
 */
export function heuristicAnalysis(
  text: string,
  platform: Platform,
  m: Metrics,
): Analysis {
  const suggestions: Suggestion[] = [];
  const strengths: string[] = [];
  const label = platformLabel(platform);
  let score = 65;

  // --- Length -------------------------------------------------------------
  if (m.overLimit) {
    score -= 20;
    suggestions.push({
      title: `Post exceeds the ${label} limit`,
      detail: `You are at ${m.characters} characters against a limit of ${m.limit}. Cut ${m.characters - m.limit} characters or split this into a thread.`,
      severity: "high",
      category: "length",
    });
  } else if (m.words < 15) {
    score -= 8;
    suggestions.push({
      title: "The post is very short",
      detail: "Under ~15 words there is rarely enough substance to earn a comment. Add a concrete detail, number, or short example.",
      severity: "medium",
      category: "length",
    });
  } else {
    strengths.push(`Length fits ${label} (${m.characters}/${m.limit} characters).`);
  }

  // --- Call to action -----------------------------------------------------
  if (!m.hasCallToAction && m.questions === 0) {
    score -= 12;
    suggestions.push({
      title: "No call to action",
      detail: "Nothing here asks the reader to do anything. Close with a direct question or a single clear ask — posts that end on a question reliably pull more comments.",
      severity: "high",
      category: "cta",
    });
  } else {
    strengths.push("Ends with a prompt for the reader (question or explicit ask).");
  }

  // --- Hashtags -----------------------------------------------------------
  const idealHashtags = platform === "instagram" ? [5, 15] : platform === "twitter" ? [1, 2] : [3, 5];
  if (m.hashtags.length === 0) {
    score -= 8;
    suggestions.push({
      title: "No hashtags",
      detail: `Add ${idealHashtags[0]}–${idealHashtags[1]} specific hashtags so the post is discoverable outside your existing followers.`,
      severity: "medium",
      category: "hashtags",
    });
  } else if (m.hashtags.length > idealHashtags[1]) {
    score -= 6;
    suggestions.push({
      title: "Too many hashtags",
      detail: `${m.hashtags.length} hashtags reads as spam on ${label}. Keep the ${idealHashtags[1]} most specific ones and drop the generic ones.`,
      severity: "medium",
      category: "hashtags",
    });
  } else {
    strengths.push(
      `${m.hashtags.length} hashtag${m.hashtags.length === 1 ? "" : "s"} — a sensible number for ${label}.`,
    );
  }

  // --- Readability --------------------------------------------------------
  if (m.readability < 45) {
    score -= 10;
    suggestions.push({
      title: "Hard to read on a phone",
      detail: `Reading ease is ${m.readability}/100 (${m.readabilityLabel}), with ${m.avgWordsPerSentence} words per sentence on average. Break long sentences into two and swap abstract nouns for plain verbs.`,
      severity: "high",
      category: "clarity",
    });
  } else if (m.readability >= 60) {
    strengths.push(`Reads easily (${m.readability}/100 — ${m.readabilityLabel}).`);
  }

  // --- Structure ----------------------------------------------------------
  if (m.words > 60 && m.paragraphs < 2) {
    score -= 8;
    suggestions.push({
      title: "One solid block of text",
      detail: "Long posts without line breaks get scrolled past. Split into 2–4 short paragraphs with the strongest line first.",
      severity: "medium",
      category: "structure",
    });
  }

  // --- Filler -------------------------------------------------------------
  if (m.fillerWords.length >= 3) {
    score -= 5;
    suggestions.push({
      title: "Filler words weaken the message",
      detail: `Found: ${m.fillerWords.join(", ")}. Deleting these almost always makes the sentence stronger.`,
      severity: "low",
      category: "tone",
    });
  }

  // --- Hook ---------------------------------------------------------------
  const firstLine = text.trim().split("\n")[0] ?? "";
  if (firstLine.length > 120) {
    score -= 6;
    suggestions.push({
      title: "The opening line is too long",
      detail: "Feeds truncate after roughly the first two lines. Front-load the payoff in a short, concrete first sentence.",
      severity: "medium",
      category: "hook",
    });
  }

  if (m.emojis === 0 && platform !== "linkedin") {
    suggestions.push({
      title: "No emoji",
      detail: "One or two well-placed emoji break up the text and lift scan-ability on visual feeds. Do not overdo it.",
      severity: "low",
      category: "tone",
    });
  }

  return {
    engagementScore: Math.max(5, Math.min(95, score)),
    scoreRationale:
      "Scored locally from length, readability, structure, hashtag use and call-to-action signals. Set LLM_API_KEY for a full model-written analysis.",
    tone: "Not assessed without the language model",
    audience: "Not assessed without the language model",
    strengths,
    suggestions,
    suggestedHashtags: [],
    rewrittenPost: "",
    alternativeHooks: [],
    degraded: true,
  };
}
