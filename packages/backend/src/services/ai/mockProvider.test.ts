import { describe, it, expect } from 'vitest';
import { mockChat } from './mockProvider';
import { filterLLMOutput } from './outputFilter';

const sys = (content: string) => ({ role: 'system' as const, content });
const usr = (content: string) => ({ role: 'user' as const, content });

describe('mockProvider', () => {
  it('is deterministic — same messages produce the same response', () => {
    const msgs = [sys('You are helpful.'), usr('I have a fever since yesterday')];
    expect(mockChat(msgs)).toEqual(mockChat(msgs));
  });

  it('returns considerations JSON that parses to the expected shape', () => {
    const r = mockChat([
      sys('Generate clinical considerations for physician review.'),
      usr('Chief Complaint: fever and cough\nGenerate clinical considerations for the physician to review.'),
    ]);
    const parsed = JSON.parse(r.content) as Array<Record<string, unknown>>;
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed.length).toBeGreaterThan(0);
    for (const c of parsed) {
      expect(typeof c.conditionName).toBe('string');
      expect(['high', 'moderate', 'low']).toContain(c.likelihood);
      expect(Array.isArray(c.supportingFactors)).toBe(true);
    }
  });

  it('returns extractable summary JSON for the summary prompt', () => {
    const r = mockChat([
      sys('Extract the structured summary as JSON.'),
      usr('Extract the structured summary from this conversation.'),
    ]);
    const parsed = JSON.parse(r.content) as Record<string, unknown>;
    expect(parsed).toHaveProperty('chiefComplaint');
    expect(parsed).toHaveProperty('symptoms');
    expect(parsed).toHaveProperty('reviewOfSystems');
  });

  it('matches symptom keywords to topical replies', () => {
    const r = mockChat([usr('I have had a bad headache all day')]);
    expect(r.content).toMatch(/headache/i);
  });

  it('falls back to a generic advisory reply', () => {
    const r = mockChat([usr('hello')]);
    expect(r.content).toMatch(/care team|clinician/i);
  });

  it('every canned output passes the regex output filter (safety invariant)', () => {
    const prompts = [
      [sys('Generate clinical considerations'), usr('fever, chest pain, headache, vomiting, rash')],
      [sys('Extract structured summary as JSON'), usr('Extract the structured summary')],
      [usr('fever and chills')],
      [usr('chest pain radiating')],
      [usr('migraine')],
      [usr('stomach pain and nausea')],
      [usr('something entirely else')],
    ];
    for (const msgs of prompts) {
      const r = mockChat(msgs);
      const filtered = filterLLMOutput(r.content);
      expect(filtered.blocked, `mock output blocked: ${r.content.slice(0, 80)}`).toBe(false);
    }
  });
});
