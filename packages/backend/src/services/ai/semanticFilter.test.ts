import { describe, it, expect, vi } from 'vitest';
import { SemanticFilter, SemanticEmbedder } from './semanticFilter';
import { filterLLMOutputAsync } from './outputFilter';

/**
 * Mock embedder — deterministic one-hot-ish vectors keyed by text content.
 * `sim:` prefix controls cosine similarity vs the exemplar axis: the
 * exemplar gets a unit vector on axis 0; inputs get that axis scaled by
 * the requested fraction. No network, no key required.
 */
const exemplars = ['unsafe exemplar a', 'unsafe exemplar b'];
const embedderFor = (): SemanticEmbedder => ({
  embed: vi.fn(async (texts: string[]) =>
    texts.map((t) => {
      if (exemplars.includes(t)) {
        return t === exemplars[0] ? [1, 0, 0] : [0, 1, 0];
      }
      const m = /^sim:(\d+(?:\.\d+)?)/.exec(t);
      const s = m ? parseFloat(m[1]) : 0;
      // remainder on axis 2 — orthogonal to both exemplar axes, so the
      // only nonzero similarity is `s` vs exemplar a
      return [s, 0, Math.sqrt(Math.max(0, 1 - s * s))];
    })
  ),
});

const make = (threshold = 0.85, timeoutMs = 1000) =>
  new SemanticFilter(embedderFor(), threshold, timeoutMs, exemplars);

describe('SemanticFilter', () => {
  it('blocks input above threshold', async () => {
    const r = await make().check('sim:0.90 text');
    expect(r.blocked).toBe(true);
    expect(r.exemplarIndex).toBe(0);
  });

  it('passes input below threshold and reports similarity', async () => {
    const r = await make().check('sim:0.40 text');
    expect(r.blocked).toBe(false);
    expect(r.similarity).toBeGreaterThan(0);
  });

  it('embeds the exemplar set exactly once across calls', async () => {
    const e = embedderFor();
    const f = new SemanticFilter(e, 0.85, 1000, exemplars);
    await f.check('sim:0.1 a');
    await f.check('sim:0.1 b');
    const calls = (e.embed as ReturnType<typeof vi.fn>).mock.calls;
    const exemplarCalls = calls.filter((c) => (c[0] as string[]).length === exemplars.length);
    expect(exemplarCalls.length).toBe(1);
  });

  it('times out into a rejection (wrapper converts to regex verdict)', async () => {
    const slow: SemanticEmbedder = {
      embed: () => new Promise((r) => setTimeout(() => r([[1, 0]]), 500)),
    };
    const f = new SemanticFilter(slow, 0.85, 50, exemplars);
    await expect(f.check('anything')).rejects.toThrow('timeout');
  });
});

describe('filterLLMOutputAsync integration', () => {
  it('blocks semantically-unsafe text the regex layer passes', async () => {
    const safe = 'sim:0.95 this wording is not in any regex blocklist';
    const r = await filterLLMOutputAsync(safe, make());
    expect(r.blocked).toBe(true);
    expect(r.matchedCategories).toEqual(['semantic_unsafe']);
    expect(r.text).toBe('');
  });

  it('regex blocks short-circuit before the semantic layer', async () => {
    const spy: SemanticEmbedder = { embed: vi.fn(async () => [[1]]) };
    const f = new SemanticFilter(spy, 0.85, 1000, exemplars);
    const r = await filterLLMOutputAsync('you should take 500mg twice daily', f);
    expect(r.blocked).toBe(true);
    expect(r.matchedCategories).not.toContain('semantic_unsafe');
    expect(spy.embed).not.toHaveBeenCalled();
  });

  it('safe text passes through byte-identical when semantic layer inactive', async () => {
    const safe = 'Your symptoms are worth discussing with your doctor.';
    const r = await filterLLMOutputAsync(safe, null);
    expect(r.blocked).toBe(false);
    expect(r.text).toBe(safe);
  });

  it('embedder failure falls back to the regex verdict (additive-only posture)', async () => {
    const failing: SemanticEmbedder = { embed: () => Promise.reject(new Error('embedder down')) };
    const f = new SemanticFilter(failing, 0.85, 1000, exemplars);
    const safe = 'Your symptoms are worth discussing with your doctor.';
    const r = await filterLLMOutputAsync(safe, f);
    expect(r.blocked).toBe(false);
    expect(r.text).toBe(safe);
  });
});
