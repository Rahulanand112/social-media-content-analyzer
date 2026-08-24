# Social Media Content Analyzer

Upload a PDF or a scanned image of a social media post. The app extracts the text — through the PDF's text layer or OCR — and returns a concrete critique of how likely the post is to earn engagement, plus a rewritten version you can paste straight into the platform.

**Live app:** _<add your deployment URL here>_

---

## What it does

1. **Upload** — drag-and-drop or file picker. PDF, PNG, JPG, WebP, BMP, up to 15 MB.
2. **Extract** —
   - *PDFs* are parsed with `pdf.js`. Text runs are re-assembled into lines and paragraphs from their position on the page, so the original layout survives instead of collapsing into one blob.
   - *Images* go through Tesseract OCR (WASM) with a live progress bar and a reported confidence score.
3. **Review and correct** — the extracted text lands in an editable box. OCR is never perfect, and the analysis runs on whatever is in that box.
4. **Analyse** — pick the target platform, then get an engagement score, measured signals, ranked suggestions, hashtag recommendations, alternative opening lines, and a full rewrite.

The interface ships light and dark themes with a toggle (defaulting to the system
preference and remembered per browser), and a **Try a sample post** button so the app can be
evaluated without hunting for a test file.

---

## Running it locally

```bash
npm install
cp .env.example .env.local     # add your API key
npm run dev                    # http://localhost:3000
```

`.env.local`:

```
LLM_API_KEY=gsk_...                              # from https://console.groq.com/keys
LLM_BASE_URL=https://api.groq.com/openai/v1      # optional
LLM_MODEL=openai/gpt-oss-120b                    # optional
```

The defaults target [Groq](https://console.groq.com), whose free tier covers this
app comfortably. Because the client speaks the plain OpenAI chat-completions
format, any compatible provider works by changing two environment variables —
point `LLM_BASE_URL` at `https://api.x.ai/v1` with an `xai-` key and a Grok model,
or at OpenAI, and no code changes.

The app runs without a key — it falls back to a local heuristic report and says so in the UI — but the model-written analysis (rewrite, hooks, tone) needs one.

Production build:

```bash
npm run build && npm start
```

---

## Deploying to Vercel

1. Push this repo to GitHub.
2. Import it at [vercel.com/new](https://vercel.com/new). The defaults are correct — no build settings to change.
3. Add `LLM_API_KEY` under **Settings → Environment Variables**.
4. Deploy.

The `prebuild` script copies the pdf.js and Tesseract assets out of `node_modules` into `public/`, so this works on a clean checkout with no extra steps.

---

## How it is put together

```
src/
  app/
    page.tsx              Upload → extract → edit → analyse flow and all UI state
    api/analyze/route.ts  The only server endpoint; keeps the API key off the client
  components/
    Dropzone.tsx          Drag-and-drop + file picker, keyboard accessible
    AnalysisReport.tsx    Score, suggestions, hashtags, rewrite
    MetricsPanel.tsx      Measured signals grid
    ScoreRing.tsx         Animated score dial
    ThemeToggle.tsx       Light/dark switch, persisted per browser
  lib/
    extract/pdf.ts        Layout-preserving PDF text extraction
    extract/ocr.ts        Tesseract OCR with progress reporting
    extract/index.ts      File validation and routing between the two
    metrics.ts            Deterministic signals (readability, hashtags, CTA, ...)
    heuristics.ts         Rules-based fallback analyser
    llm.ts                Model client, response parsing and normalisation
    types.ts              Shared types and platform definitions
scripts/                  Build-time asset copying (pdf.js worker, Tesseract engine)
```

### Design decisions worth calling out

**Extraction runs in the browser, not on the server.** Files never leave the user's machine, uploads cost nothing, and OCR — which can take 30+ seconds on a large scan — is not fighting a serverless function timeout. The server only ever sees the extracted text.

**pdf.js gives you positioned text runs, not lines.** Joining them naively destroys the layout. `lib/extract/pdf.ts` groups runs by baseline into lines, then infers paragraph breaks from vertical gaps — using a low percentile of the gaps on the page as the "single spacing" baseline rather than the median, because in a post with many blank lines the breaks can be the majority and would drag a median right past them.

**Metrics are computed locally and passed to the model as grounding.** Character counts, readability, and hashtag counts are things code does exactly and language models do approximately. Sending them in the prompt means the model critiques the actual post rather than estimating its shape, and it gives the app something useful to show if the API call fails.

**The app degrades instead of erroring.** No API key, a timeout, or a rate limit all fall through to the heuristic analyser with a visible notice. A rejected key is surfaced as a real error instead, because that is a configuration problem the operator has to fix — and it is detected by inspecting the response body rather than the status code, since providers answer a bad key with 400 as readily as 401.

**Tesseract's engine is self-hosted.** `tesseract.js` defaults to pulling its worker, WASM core, and language model from a public CDN — an uncontrolled runtime dependency that fails hard when the CDN is blocked. `scripts/copy-ocr-assets.mjs` copies all three out of `node_modules` at build time and the app serves them itself.

**Theming is token-level, not class-level.** Every colour is a CSS custom property redefined
in three places — the base `:root`, a `prefers-color-scheme` block, and an explicit
`[data-theme]` block — so the page resolves correctly whether the viewer has chosen a theme or
is following their system. An inline script applies the stored choice before first paint,
which is what stops the light-to-dark flash on load. Motion is defined once as a shared easing
and a `--d` stagger property, and the whole system is disabled under `prefers-reduced-motion`.

**Fonts are linked, not bundled through `next/font`.** `next/font/google` fetches at build
time, which makes a deploy fail outright if Google Fonts is unreachable. A stylesheet link
degrades to the fallback stack instead.

**Model output is normalised before it reaches the UI.** `lib/llm.ts` strips stray markdown fences, clamps the score, and coerces unknown severity/category values to safe defaults, so a malformed response degrades a field rather than crashing the page.

---

## Dependencies

Five runtime dependencies, all load-bearing:

| Package | Why |
|---|---|
| `next`, `react`, `react-dom` | Framework |
| `pdfjs-dist` | PDF text extraction |
| `tesseract.js` | OCR |

The model call is a plain `fetch` against an OpenAI-compatible endpoint — no vendor SDK, which is also what makes the provider swappable by configuration. `@tesseract.js-data/eng` is a dev dependency because it is only a source for a build-time asset copy.

---

## Error handling

| Case | Behaviour |
|---|---|
| Unsupported file type | Rejected before any parsing, with the file name in the message |
| File over 15 MB / empty file | Rejected with the actual size |
| PDF with no text layer | Explains it is a scan and to upload it as an image instead |
| Low OCR confidence | Warns with the confidence figure and points at the editable text box |
| No API key | Heuristic report + notice |
| Rejected API key | Surfaced as an error — it needs fixing. Detected from the response body, not the status code, since providers return 400 as often as 401 for a bad key |
| Provider timeout / rate limit / 5xx | Heuristic report + notice naming the cause |
| Text over 20,000 characters | 413 with the actual length |
