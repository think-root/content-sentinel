import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PromptSettings } from './maestro';

const promptSettings = vi.hoisted(() => ({ current: {} as PromptSettings }));
const apiFetch = vi.hoisted(() => vi.fn());

vi.mock('./maestro', () => ({ getPromptSettings: async () => promptSettings.current }));
vi.mock('./client', () => ({ API_BASE: { alchemist: '/alchemist', maestro: '/maestro' }, apiFetch }));
vi.mock('../lib/requestQueue', () => ({
  createRequestSignature: async () => 'signature',
  queueRequest: (request: () => Promise<unknown>) => request(),
}));

const { autoGenerate, manualGenerate, testLlmSettings } = await import('./alchemist');

const sentConfig = async (generate: () => Promise<unknown>, reasoning_effort?: string) => {
  promptSettings.current = {
    use_direct_url: false,
    llm_provider: 'openrouter',
    model: 'some/model',
    temperature: 0.1,
    content: 'prompt',
    reasoning_effort,
  };
  apiFetch.mockResolvedValue(new Response(JSON.stringify({ status: 'ok', added: [], dont_added: [] })));
  await generate();
  return JSON.parse(apiFetch.mock.calls[0][1].body).llm_config;
};

afterEach(() => apiFetch.mockReset());

describe.each([
  ['manualGenerate', () => manualGenerate('https://github.com/a/b')],
  ['autoGenerate', () => autoGenerate(5, 'github', 'daily', 'en', 'past_24_hours', 'All')],
])('%s', (_name, generate) => {
  it('sends the chosen reasoning effort', async () => {
    expect(await sentConfig(generate, 'low')).toHaveProperty('reasoning_effort', 'low');
  });

  it('leaves the effort out for the provider default', async () => {
    expect(await sentConfig(generate, '')).not.toHaveProperty('reasoning_effort');
  });
});

describe('testLlmSettings', () => {
  const form = {
    use_direct_url: false,
    llm_provider: 'openrouter',
    model: 'unsaved/model',
    temperature: 0.1,
    content: 'prompt',
    llm_output_language: '',
    reasoning_effort: 'low',
  };

  it('sends the values of the form, the way they would be saved', async () => {
    const result = { status: 'error', step: 'provider', error: 'invalid effort', duration_ms: 5 };
    apiFetch.mockResolvedValue(new Response(JSON.stringify(result)));

    const { signal } = new AbortController();
    expect(await testLlmSettings(form, signal)).toEqual(result);
    expect(apiFetch.mock.calls[0][1].signal).toBe(signal);
    expect(apiFetch.mock.calls[0][0]).toBe('/alchemist/test-llm/');
    expect(JSON.parse(apiFetch.mock.calls[0][1].body)).toEqual({
      use_direct_url: false,
      llm_provider: 'openrouter',
      llm_output_language: 'en',
      llm_config: {
        model: 'unsaved/model',
        temperature: 0.1,
        reasoning_effort: 'low',
        messages: [{ role: 'system', content: 'prompt' }],
      },
    });
  });

  it('explains a missing endpoint', async () => {
    apiFetch.mockResolvedValue(new Response('404 page not found', { status: 404 }));
    await expect(testLlmSettings(form)).rejects.toThrow(/Update it/);
  });
});
