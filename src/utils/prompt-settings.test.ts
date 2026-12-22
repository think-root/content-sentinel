import { describe, expect, it } from 'vitest';
import type { PromptSettings } from '@/api/maestro';
import { REASONING_EFFORTS, buildLlmConfig, hasPromptChanges, normalizePromptForm, toPromptForm } from './prompt-settings';

const settings = (overrides: Partial<PromptSettings> = {}): PromptSettings => ({
  use_direct_url: false,
  llm_provider: 'openrouter',
  model: 'some/model',
  temperature: 0.1,
  content: 'prompt',
  llm_output_language: 'en,uk',
  ...overrides,
});

it('has no empty select value, which Radix rejects', () => {
  expect(REASONING_EFFORTS.every(({ value }) => value !== '')).toBe(true);
});

it.each([['', 'en'], ['  ', 'en'], ['EN,uk', 'en,uk']])('saves languages %j as %j', (typed, saved) => {
  const form = toPromptForm(settings({ llm_output_language: typed }));
  expect(normalizePromptForm(form)).toEqual({ ...form, llm_output_language: saved });
});

describe('buildLlmConfig', () => {
  it.each([undefined, ''])('leaves the effort out when it is %j', (reasoning_effort) => {
    expect(buildLlmConfig(settings({ reasoning_effort }))).toEqual({
      model: 'some/model',
      temperature: 0.1,
      messages: [{ role: 'system', content: 'prompt' }],
    });
    expect(buildLlmConfig(settings({ reasoning_effort }))).not.toHaveProperty('reasoning_effort');
  });

  it('sends the chosen effort', () => {
    expect(buildLlmConfig(settings({ reasoning_effort: 'low' }))).toHaveProperty('reasoning_effort', 'low');
  });
});

describe('hasPromptChanges', () => {
  it('treats settings cached before the effort existed as unchanged', () => {
    const cached = settings({ llm_output_language: undefined });
    const form = toPromptForm(cached);
    expect(hasPromptChanges(form, cached)).toBe(false);
    expect(hasPromptChanges({ ...form, temperature: 0.9 }, cached)).toBe(true);
    expect(hasPromptChanges({ ...form, temperature: cached.temperature }, cached)).toBe(false);
  });

  it('detects choosing an effort and going back to the default', () => {
    const cached = settings();
    expect(hasPromptChanges({ ...toPromptForm(cached), reasoning_effort: 'low' }, cached)).toBe(true);

    const saved = settings({ reasoning_effort: 'low' });
    expect(hasPromptChanges({ ...toPromptForm(saved), reasoning_effort: '' }, saved)).toBe(true);
  });
});
