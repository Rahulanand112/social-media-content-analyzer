import { NextResponse } from "next/server";
import { analyseWithLlm, LlmError } from "@/lib/llm";
import { heuristicAnalysis } from "@/lib/heuristics";
import { computeMetrics } from "@/lib/metrics";
import { PLATFORMS, type Platform } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_TEXT_LENGTH = 20_000;

/**
 * The only server-side endpoint in the app. Extraction happens in the browser;
 * this exists purely so the model provider's API key stays out of the client bundle.
 */
export async function POST(request: Request) {
  let body: { text?: unknown; platform?: unknown };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  const platform = (
    PLATFORMS.some((p) => p.id === body.platform) ? body.platform : "generic"
  ) as Platform;

  if (!text) {
    return NextResponse.json({ error: "No text to analyse." }, { status: 400 });
  }
  if (text.length > MAX_TEXT_LENGTH) {
    return NextResponse.json(
      { error: `Text is too long (${text.length} characters). The limit is ${MAX_TEXT_LENGTH}.` },
      { status: 413 },
    );
  }

  const metrics = computeMetrics(text, platform);
  const apiKey = process.env.LLM_API_KEY;

  // No key configured: still return something useful rather than an error page.
  if (!apiKey) {
    return NextResponse.json({
      analysis: heuristicAnalysis(text, platform, metrics),
      metrics,
      notice:
        "Running in offline mode — LLM_API_KEY is not set, so this report comes from local heuristics only.",
    });
  }

  try {
    const analysis = await analyseWithLlm(text, platform, metrics, apiKey);
    return NextResponse.json({ analysis, metrics });
  } catch (error) {
    const message = error instanceof LlmError ? error.message : "Analysis failed.";

    // A bad key is a configuration problem the operator must fix, so surface it
    // as a real error rather than quietly serving a degraded report.
    if (error instanceof LlmError && error.isAuthError) {
      return NextResponse.json({ error: message }, { status: 502 });
    }

    // Anything else is transient: fall back so the user still gets a report.
    return NextResponse.json({
      analysis: heuristicAnalysis(text, platform, metrics),
      metrics,
      notice: `The model provider was unreachable (${message}) — showing the local heuristic report instead.`,
    });
  }
}
