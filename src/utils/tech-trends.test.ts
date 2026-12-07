import { describe, expect, it } from 'vitest';
import { aggregateMetadataTrends, formatTechLabel, hasMetadata } from './tech-trends';

describe('hasMetadata', () => {
  it.each([
    [{ topics: ['cli'] }, true],
    [{ topics: [] }, true],
    [{ topics: null }, false],
    [{}, false],
    [{ language: 'Go' }, false],
  ])('reports %j as %s', (repo, expected) => {
    expect(hasMetadata(repo)).toBe(expected);
  });
});

describe('aggregateMetadataTrends', () => {
  const repos = [
    { topics: ['cli', 'rust', 'Rust'], language: 'Rust' },
    { topics: ['cli', 'self-hosted'], language: 'Go' },
    { topics: ['cli', 'rust', 'self-hosted'], language: 'Rust' },
    { topics: ['llm'], language: null },
    { topics: null, language: null },
    { topics: [], language: 'Go' },
  ];

  it('counts each topic once per repository, lowercased, and hides one-offs', () => {
    expect(aggregateMetadataTrends(repos, 'topics')).toEqual([
      { keyword: 'cli', count: 3 },
      { keyword: 'rust', count: 2 },
      { keyword: 'self-hosted', count: 2 },
    ]);
  });

  it('counts primary languages and skips repositories without one', () => {
    expect(aggregateMetadataTrends(repos, 'languages', { minRecurringItems: 1 })).toEqual([
      { keyword: 'Go', count: 2 },
      { keyword: 'Rust', count: 2 },
    ]);
  });

  it('falls back to the top values when few recur', () => {
    expect(aggregateMetadataTrends([{ topics: ['ai', 'go'] }, { topics: ['ai', 'zig'] }], 'topics', { fallbackLimit: 2 })).toEqual([
      { keyword: 'ai', count: 2 },
      { keyword: 'go', count: 1 },
    ]);
  });

  it('caps recurring values at limit', () => {
    const many = [{ topics: ['a', 'b', 'c'] }, { topics: ['a', 'b', 'c'] }];
    expect(aggregateMetadataTrends(many, 'topics', { limit: 2 })).toEqual([
      { keyword: 'a', count: 2 },
      { keyword: 'b', count: 2 },
    ]);
  });

  it('trims topics and languages and drops blank ones', () => {
    expect(
      aggregateMetadataTrends(
        [{ topics: ['  CLI ', '  ', ''], language: ' Go ' }, { topics: ['cli'], language: 'Go' }],
        'topics',
        { minRecurringItems: 1 },
      ),
    ).toEqual([{ keyword: 'cli', count: 2 }]);
    expect(
      aggregateMetadataTrends([{ language: ' Go ' }, { language: 'Go' }], 'languages', { minRecurringItems: 1 }),
    ).toEqual([{ keyword: 'Go', count: 2 }]);
  });

  it('ranks languages by count and hides one-offs by default', () => {
    const repos = [
      ...Array.from({ length: 3 }, () => ({ topics: [], language: 'TypeScript' })),
      ...Array.from({ length: 2 }, () => ({ topics: [], language: 'Go' })),
      ...Array.from({ length: 2 }, () => ({ topics: [], language: 'Rust' })),
      { topics: [], language: 'Zig' },
    ];
    expect(aggregateMetadataTrends(repos, 'languages')).toEqual([
      { keyword: 'TypeScript', count: 3 },
      { keyword: 'Go', count: 2 },
      { keyword: 'Rust', count: 2 },
    ]);
  });

  it('returns nothing without metadata', () => {
    expect(aggregateMetadataTrends([], 'topics')).toEqual([]);
    expect(aggregateMetadataTrends([{ topics: null }, { topics: [] }], 'topics')).toEqual([]);
    expect(aggregateMetadataTrends([{ topics: [], language: '  ' }], 'languages')).toEqual([]);
  });
});

describe('formatTechLabel', () => {
  it.each(['GPT-4', 'OpenAI', 'Claude Code', 'Wi-Fi', 'Objective-C', 'self-hosted'])('leaves %s intact', (label) => {
    expect(formatTechLabel(label, 12)).toBe(label);
  });

  it.each(['text-to-speech', 'machine-learning'])('does not cut the hyphenated topic %s that fits', (label) => {
    expect(formatTechLabel(label, 16)).toBe(label);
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
    ['Foo Bar... Baz', 13, 'Foo Bar...'],
  ])('trims a separator before the ellipsis in %s', (label, maxChars, expected) => {
    expect(formatTechLabel(label, maxChars)).toBe(expected);
  });

  it('keeps a label of exactly maxChars and shortens one past it', () => {
    expect(formatTechLabel('Polymarket12', 12)).toBe('Polymarket12');
    expect(formatTechLabel('Polymarket123', 12)).toBe('Polymarke...');
  });
});
