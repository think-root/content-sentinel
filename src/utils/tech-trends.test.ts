import { describe, expect, it } from 'vitest';
import { extractKeywords, formatTechLabel } from './tech-trends';

describe('extractKeywords', () => {
  it.each([
    'High-performance',
    'Open-source',
    'Self-hosted',
    'Cross-platform',
    'Real-time',
    'End-to-end',
    'Experience-Driven',
    'Black-Box',
    'Curated',
    'Automated',
  ])('drops the descriptor %s', (word) => {
    expect(extractKeywords(`${word} things for everyone.`)).not.toContain(word);
    expect(extractKeywords(`A tool that is ${word} by design.`)).not.toContain(word);
  });

  it('drops a long capitalized slogan and everything in it', () => {
    expect(extractKeywords('Experience-Driven Black-Box Cost Control for LLM apps')).toEqual(['LLM']);
  });

  it.each(['Python', 'Rust', 'Kubernetes'])('keeps %s at the start of a sentence', (name) => {
    expect(extractKeywords(`${name} library for parsing logs.`)).toContain(name);
  });

  it.each(['Wi-Fi', 'Objective-C', 'GPT-4', 'D-Bus', 'DAW-like', 'CPython', 'OpenAI'])(
    'keeps the name %s',
    (name) => {
      expect(extractKeywords(`Bindings for ${name} written in plain code.`)).toContain(name);
    },
  );

  it('keeps consecutive capitalized words as one name', () => {
    const keywords = extractKeywords('An extension for Claude Code users.');
    expect(keywords).toContain('Claude Code');
    expect(keywords).not.toContain('Claude');
  });

  it('strips a leading stop word from a run', () => {
    expect(extractKeywords('The OpenAI client, rewritten.')).toContain('OpenAI');
    expect(extractKeywords('The Claude Agent SDK, explained.')).toContain('Claude Agent SDK');
  });

  it('strips a descriptor next to a name', () => {
    expect(extractKeywords('Open-source Kubernetes operator.')).toContain('Kubernetes');
    expect(extractKeywords('Ships Kubernetes Open-source and free.')).toEqual(['Ships Kubernetes']);
  });

  it.each([
    ['Open-source Framework for Go.', ['Go']],
    ['Self-hosted Dashboard for Grafana.', ['Grafana']],
    ['Open-source Modern Kubernetes operator.', ['Kubernetes']],
  ])('strips stop words exposed by a leading descriptor in %s', (text, expected) => {
    expect(extractKeywords(text)).toEqual(expected);
  });

  it.each([
    ['Use Foo High-performance Bar today.', []],
    ['One Two Three Four for Rust.', ['Rust']],
    ['The New Tool, again.', []],
    ['Open-source High-performance stuff.', []],
    ['The X marks the spot.', []],
  ])('drops a run that is no name in %s', (text, expected) => {
    expect(extractKeywords(text)).toEqual(expected);
  });

  it('splits slash-separated names', () => {
    expect(extractKeywords('built on OpenAI/Gemini models.')).toEqual(['OpenAI', 'Gemini']);
  });
});

describe('formatTechLabel', () => {
  it.each(['GPT-4', 'OpenAI', 'Claude Code', 'Wi-Fi', 'Objective-C'])('leaves %s intact', (label) => {
    expect(formatTechLabel(label, 12)).toBe(label);
  });

  it.each([
    ['Experience-Driven Black-Box Cost Control', 12, 'Experienc...'],
    ['Experience-Driven Black-Box Cost Control', 20, 'Experience-Driven...'],
    ['High-performance-engine', 16, 'High-performa...'],
    ['Model Context Protocol', 16, 'Model Context...'],
    ['Polymarket Analytics', 12, 'Polymarke...'],
  ])('shortens %s to %i characters', (label, maxChars, expected) => {
    const result = formatTechLabel(label, maxChars);
    expect(result).toBe(expected);
    expect(result.length).toBeLessThanOrEqual(maxChars);
    expect(result).not.toMatch(/[\s.-]\.\.\.$/);
  });

  it.each([
    ['Model Context', 9, 'Model...'],
    ['Wi-Fi Router', 6, 'Wi...'],
    ['Foo Bar... Baz', 16, 'Foo Bar...'],
  ])('trims a separator before the ellipsis in %s', (label, maxChars, expected) => {
    expect(formatTechLabel(label, maxChars)).toBe(expected);
  });

  it('keeps a label of exactly maxChars and shortens one past it', () => {
    expect(formatTechLabel('Polymarket12', 12)).toBe('Polymarket12');
    expect(formatTechLabel('Polymarket123', 12)).toBe('Polymarke...');
  });
});
