# ADR-004: AI safety pipeline enforced inside LLMService

## Status
Accepted

## Context
Patient data went raw to LLM providers; output was unfiltered. The
legacy codebase had a PII stripper and output filter that were never
wired in.

## Decision
- `LLMService.chat()` is the single chokepoint: every message is
  PII-stripped before any provider call (abort on strip failure —
  unstripped text never reaches an LLM)
- Every response is filtered by `outputFilter` (blocked →
  `LLMOutputBlockedError`); blocked output never reaches callers
- A second semantic layer (`semanticFilter`, `filterLLMOutputAsync`)
  embeds output and blocks on max cosine similarity vs a curated
  unsafe-exemplar set — catches paraphrases the regex structurally
  cannot. Strictly additive: it can only block text the regex passed,
  and on embedder error/timeout the regex verdict stands. Embedding
  backend via `AI_EMBEDDING_PROVIDER` (`auto`|`openai`|`local`): OpenAI
  embeddings when a key exists, else a local ONNX model
  (`Xenova/bge-small-en-v1.5`, ~33MB, no key/network after first
  download). Calibrated on local model: evasion-corpus min similarity
  0.803, safe-corpus max 0.728 → default `AI_SEMANTIC_THRESHOLD=0.75`.
  Re-measure with `AI_EMBEDDING_PROVIDER=local npx vitest run
  semanticFilter.eval` (or set `OPENAI_API_KEY` for the API path)
- `patientChat` degrades to a fixed safe fallback on failure
  (`text_llm → fixed` chain from PORT-NOTES)
- AI output is advisory framing only; doctor approval is required for
  anything to reach the medical record (`differentials` status workflow)

## Consequences
- PII never leaves for the provider unstripped; unsafe output never
  reaches dashboards
- New LLM call sites automatically inherit protection via `chat()`
- Structured callers (considerations, summaries) fail closed on errors
