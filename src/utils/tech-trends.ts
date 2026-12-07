export interface TrendMetric {
  keyword: string;
  count: number;
}

/** Which GitHub metadata the trends chart counts. */
export type TrendDimension = 'topics' | 'languages';

/** The GitHub metadata content-alchemist stores per repository. */
export interface RepositoryMetadata {
  /** null or absent: not fetched yet. []: fetched, the repository has no topics. */
  topics?: string[] | null;
  language?: string | null;
}

/** Whether GitHub metadata was fetched for the repository at all. */
export const hasMetadata = (repo: RepositoryMetadata): boolean => Array.isArray(repo.topics);

interface RankTrendsOptions {
  limit?: number;
  minCount?: number;
  minRecurringItems?: number;
  fallbackLimit?: number;
}

/**
 * How many repositories carry each value, most common first. Values seen in one
 * repository only are a long flat tail, so they are left out once at least
 * minRecurringItems values recur; a quiet period falls back to the top fallbackLimit.
 */
const rankTrends = (
  valuesPerRepo: string[][],
  { limit = 15, minCount = 2, minRecurringItems = 3, fallbackLimit = 8 }: RankTrendsOptions = {},
): TrendMetric[] => {
  const counts = new Map<string, number>();

  for (const values of valuesPerRepo) {
    for (const value of new Set(values)) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }

  const sorted = [...counts.entries()]
    .map(([keyword, count]) => ({ keyword, count }))
    .sort((a, b) => b.count - a.count || a.keyword.localeCompare(b.keyword));

  const recurring = sorted.filter((item) => item.count >= minCount);

  return recurring.length >= minRecurringItems
    ? recurring.slice(0, limit)
    : sorted.slice(0, fallbackLimit);
};

/** Top GitHub topics or primary languages across the repositories. */
export const aggregateMetadataTrends = (
  repos: RepositoryMetadata[],
  dimension: TrendDimension,
  options?: RankTrendsOptions,
): TrendMetric[] => {
  const valuesPerRepo = repos.map((repo) => {
    if (dimension === 'languages') {
      const language = repo.language?.trim();
      return language ? [language] : [];
    }
    return (repo.topics ?? []).map((topic) => topic.trim().toLowerCase()).filter(Boolean);
  });

  return rankTrends(valuesPerRepo, options);
};

const ELLIPSIS = '...';

/**
 * A chart axis label of at most maxChars characters, ellipsis included, so it
 * stays on one line. Hyphenated topics such as "text-to-speech" are one name and
 * are cut only by length.
 */
export const formatTechLabel = (label: string, maxChars: number): string => {
  if (label.length <= maxChars) return label;

  const text = label.slice(0, Math.max(1, maxChars - ELLIPSIS.length));
  return `${text.replace(/[\s.-]+$/, '')}${ELLIPSIS}`;
};
