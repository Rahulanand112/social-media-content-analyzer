import { platformLabel, type Analysis, type Metrics, type Platform } from "./types";

/**
 * Thin client for xAI's Grok. The API is OpenAI-compatible, so this is a single
 * fetch — pulling in a whole SDK for one endpoint would be dead weight.
 */

/** Overridable so the client can be pointed at a mock in tests. */
const BASE_URL = process.env.XAI_BASE_URL || "https://api.x.ai/v1";
const DEFAULT_MODEL = "grok-4.6";
const TIMEOUT_MS = 45_000;

export class GrokError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
  }
}

const SYSTEM_PROMPT = `You are a senior social media strategist. You review draft posts and give specific, actionable feedback that increases engagement.

Rules:
- Be concrete. "Add a hook" is useless; "Open with the 40% number instead of burying it in line 3" is useful.
- Quote the user's own words when pointing at a problem.
- Never invent facts, statistics, or claims that are not in the post.
- Judge against the norms of the target platform.
- Return ONLY valid JSON matching the schema. No markdown fences, no commentary.`;

function buildUserPrompt(text: string, platform: Platform, metrics: Metrics): string {
  return `Analyse this ${platformLabel(platform)} post.

--- POST ---
${text}
--- END POST ---

Measured signals (computed locally, treat as ground truth):
- ${metrics.characters} characters (platform limit ${metrics.limit}${metrics.overLimit ? " — OVER LIMIT" : ""})
- ${metrics.words} words, ${metrics.sentences} sentences, ${metrics.paragraphs} paragraphs
- Average ${metrics.avgWordsPerSentence} words per sentence
- Flesch reading ease ${metrics.readability}/100 (${metrics.readabilityLabel})
- Hashtags: ${metrics.hashtags.length ? metrics.hashtags.join(" ") : "none"}
- Mentions: ${metrics.mentions.length}, links: ${metrics.links}, emoji: ${metrics.emojis}, questions: ${metrics.questions}
- Explicit call to action detected: ${metrics.hasCallToAction ? "yes" : "no"}

Return JSON with exactly this shape:
{
  "engagementScore": <integer 0-100, how likely this post is to earn engagement as written>,
  "scoreRationale": "<one sentence explaining the score>",
  "tone": "<2-4 words, e.g. 'formal and technical'>",
  "audience": "<who this post appears to be written for>",
  "strengths": ["<what already works, 2-4 items>"],
  "suggestions": [
    {
      "title": "<short imperative fix>",
      "detail": "<1-2 sentences, quoting the post where relevant>",
      "severity": "high" | "medium" | "low",
      "category": "hook" | "structure" | "cta" | "hashtags" | "tone" | "length" | "clarity"
    }
  ],
  "suggestedHashtags": ["#specific", "#relevant"],
  "rewrittenPost": "<the full post rewritten applying your suggestions, ready to paste>",
  "alternativeHooks": ["<3 alternative opening lines>"]
}

Give 3-6 suggestions ordered by impact, highest first.`;
}

/** The model is instructed to return bare JSON, but strip fences defensively. */
function parseJson(content: string): unknown {
  const cleaned = content
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new GrokError("The model did not return JSON.");
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

/** Coerce the model's output into our shape so a stray field cannot crash the UI. */
function normalise(raw: unknown): Analysis {
  const r = raw as Record<string, unknown>;
  const strArray = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

  const score = Number(r.engagementScore);

  return {
    engagementScore: Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 50,
    scoreRationale: typeof r.scoreRationale === "string" ? r.scoreRationale : "",
    tone: typeof r.tone === "string" ? r.tone : "Unknown",
    audience: typeof r.audience === "string" ? r.audience : "Unknown",
    strengths: strArray(r.strengths),
    suggestions: Array.isArray(r.suggestions)
      ? r.suggestions
          .map((s) => s as Record<string, unknown>)
          .filter((s) => typeof s?.title === "string")
          .map((s) => ({
            title: String(s.title),
            detail: typeof s.detail === "string" ? s.detail : "",
            severity: (["high", "medium", "low"].includes(String(s.severity))
              ? s.severity
              : "medium") as Analysis["suggestions"][number]["severity"],
            category: (["hook", "structure", "cta", "hashtags", "tone", "length", "clarity"].includes(
              String(s.category),
            )
              ? s.category
              : "clarity") as Analysis["suggestions"][number]["category"],
          }))
      : [],
    suggestedHashtags: strArray(r.suggestedHashtags),
    rewrittenPost: typeof r.rewrittenPost === "string" ? r.rewrittenPost : "",
    alternativeHooks: strArray(r.alternativeHooks),
  };
}

export async function analyseWithGrok(
  text: string,
  platform: Platform,
  metrics: Metrics,
  apiKey: string,
): Promise<Analysis> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.XAI_MODEL || DEFAULT_MODEL,
        temperature: 0.4,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: buildUserPrompt(text, platform, metrics) },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "");
      if (response.status === 401) throw new GrokError("The xAI API key was rejected.", 401);
      if (response.status === 429) throw new GrokError("xAI rate limit hit. Wait a moment and retry.", 429);
      throw new GrokError(`xAI returned ${response.status}. ${body.slice(0, 200)}`, response.status);
    }

    const payload = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new GrokError("xAI returned an empty response.");

    return normalise(parseJson(content));
  } catch (error) {
    if (error instanceof GrokError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new GrokError("The request to xAI timed out.");
    }
    throw new GrokError(error instanceof Error ? error.message : "Unknown error calling xAI.");
  } finally {
    clearTimeout(timeout);
  }
}
