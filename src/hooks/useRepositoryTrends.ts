import { useState, useEffect, useCallback, useRef } from 'react';
import { getRepositories } from '../api/alchemist';
import { aggregateMetadataTrends, hasMetadata, type RepositoryMetadata, type TrendMetric } from '../utils/tech-trends';
import type { TimeRange } from './useOverviewHistory';

interface UseRepositoryTrendsResult {
  topicTrends: TrendMetric[];
  languageTrends: TrendMetric[];
  /** Repositories in the period. */
  totalRepos: number;
  /** Of those, the ones whose GitHub metadata has been fetched. */
  reposWithMetadata: number;
  loading: boolean;
  error: string | null;
}

interface TrendsState {
  topicTrends: TrendMetric[];
  languageTrends: TrendMetric[];
  totalRepos: number;
  reposWithMetadata: number;
}

const EMPTY_TRENDS: TrendsState = { topicTrends: [], languageTrends: [], totalRepos: 0, reposWithMetadata: 0 };

export const useRepositoryTrends = (timeRange: TimeRange, sortBy: 'date_added' | 'date_posted' = 'date_added'): UseRepositoryTrendsResult => {
  const [trends, setTrends] = useState<TrendsState>(EMPTY_TRENDS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchTrends = useCallback(async () => {
    setLoading(true);
    setError(null);

    // Each run checks its own controller: reading the ref would see a newer
    // run's controller, and a superseded run would overwrite newer results.
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const now = new Date();
      const cutoffDate = new Date();
      
      switch (timeRange) {
        case '24h': cutoffDate.setDate(now.getDate() - 1); break;
        case '7d': cutoffDate.setDate(now.getDate() - 7); break;
        case '30d': cutoffDate.setDate(now.getDate() - 30); break;
        case '90d': cutoffDate.setDate(now.getDate() - 90); break;
      }

      let totalRepos = 0;
      const reposWithMetadata: RepositoryMetadata[] = [];
      let page = 1;
      const pageSize = 50;
      let keepFetching = true;

      while (keepFetching) {
        // Check for abort signal
        if (controller.signal.aborted) return;

        // Fetch page
        const response = await getRepositories(
          pageSize,
          undefined, // posted filter (undefined = all)
          false, // fetchAll
          sortBy,
          'DESC', // Newest first to allow early exit
          page,
          pageSize
        );

        if (!response || !response.data || response.data.items.length === 0) {
          keepFetching = false;
          break;
        }

        const items = response.data.items;
        
        // Process items
        for (const repo of items) {
          const dateStr = sortBy === 'date_posted' ? repo.date_posted : repo.date_added;
          const dateValue = dateStr ? new Date(dateStr) : (sortBy === 'date_added' ? new Date() : null);
          if (!dateValue) continue;

          if (dateValue < cutoffDate) {
            keepFetching = false; 
             break; 
          }

          totalRepos++;
          if (hasMetadata(repo)) {
            reposWithMetadata.push(repo);
          }
        }
        
        // Prepare next page
        page++;
        
        // Safety break for very large datasets if needed, or if API returns total pages we can check.
        if (page > (response.data.total_pages || 100)) {
            keepFetching = false;
        }
      }

      if (controller.signal.aborted) return;

      setTrends({
        topicTrends: aggregateMetadataTrends(reposWithMetadata, 'topics', { limit: 15 }),
        languageTrends: aggregateMetadataTrends(reposWithMetadata, 'languages', { limit: 15 }),
        totalRepos,
        reposWithMetadata: reposWithMetadata.length,
      });

    } catch (err) {
      if (!controller.signal.aborted && (err as Error).name !== 'AbortError') {
        console.error("Failed to fetch repository trends:", err);
        setError("Failed to load trends");
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [timeRange, sortBy]);

  useEffect(() => {
    fetchTrends();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [fetchTrends]);

  return { ...trends, loading, error };
};
