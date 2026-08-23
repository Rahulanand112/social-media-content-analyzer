# Approach

*(199 words)*

I split it into three independent stages — extract, measure, interpret — so each could fail without taking the others down.

**Extraction runs entirely in the browser.** PDFs go through pdf.js, images through Tesseract WASM. This keeps files off the server, avoids serverless timeouts on slow OCR, and means only text crosses the network. pdf.js returns positioned text runs, not lines, so I rebuild lines by grouping runs on a shared baseline and infer paragraph breaks from vertical gaps — using a low percentile of the page's gaps as the single-spacing baseline, since a median collapses when a post has more blank lines than not.

**Measurement is deterministic code, not the model.** Character counts, readability, and CTA detection are things code does exactly. I compute them locally and pass them in as ground truth, so the model critiques the real post instead of estimating its shape.

**Interpretation is an LLM,** called through one server route, keeping the key server-side. The client speaks plain OpenAI-compatible JSON, so swapping provider is two environment variables. Responses are normalised — fences stripped, scores clamped, unknown enums coerced — before rendering. If the call fails, a rules-based analyser produces a smaller report and the UI says why.
