import { describe, expect, it } from 'vitest';
import { llmTestHttpError, parseLlmTestResult, splitByLanguage } from './llm-test';

describe('llmTestHttpError', () => {
  it.each([
    [404, '404 page not found', /Update it/],
    [429, 'Rate limit exceeded. Try again in a minute.', /Rate limit/],
    [524, '<html>timeout</html>', /took too long/],
    [400, 'Invalid language codes: zz\n', /^Invalid language codes: zz$/],
    [502, '{"status":"error","message":"alchemist is unreachable"}', /^alchemist is unreachable$/],
    [500, '<!DOCTYPE html><html></html>', /status 500/],
    [500, '', /status 500/],
    [500, 'null', /status 500/],
    [500, '{"message":5}', /status 500/],
    [401, 'Invalid token', /ALCHEMIST_TOKEN/],
  ])('explains %i %j', (status, body, message) => {
    expect(llmTestHttpError(status, body)).toMatch(message);
  });
});

describe('parseLlmTestResult', () => {
  it('returns a valid answer', () => {
    expect(parseLlmTestResult('{"status":"ok","text":"A tool.","duration_ms":5}'))
      .toEqual({ status: 'ok', text: 'A tool.', duration_ms: 5 });
  });

  it.each(['<html></html>', 'null', '{"status":"success"}', '{"status":"ok"}'])('rejects %j', (body) => {
    expect(() => parseLlmTestResult(body)).toThrow('Unexpected answer');
  });
});

describe('splitByLanguage', () => {
  it('splits text in several languages', () => {
    expect(splitByLanguage('===(en)A tool.===(uk)Інструмент.===')).toEqual([
      { code: 'en', text: 'A tool.' },
      { code: 'uk', text: 'Інструмент.' },
    ]);
  });

  it('keeps a === inside the text', () => {
    expect(splitByLanguage('===(en)Compares with === in JS.===')).toEqual([
      { code: 'en', text: 'Compares with === in JS.' },
    ]);
  });

  it('keeps other text whole', () => {
    expect(splitByLanguage('A tool.')).toEqual([{ code: '', text: 'A tool.' }]);
  });
});
