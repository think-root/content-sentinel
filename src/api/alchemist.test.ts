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

const { autoGenerate, manualGenerate } = await import('./alchemist');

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
