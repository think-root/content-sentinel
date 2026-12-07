import { useState, useEffect, useCallback, useRef } from 'react';
import { getRepositories } from '../api/alchemist';
import { aggregateTrends, type TrendMetric } from '../utils/tech-trends';
import type { TimeRange } from './useOverviewHistory';

interface UseRepositoryTrendsResult {
  trends: TrendMetric[];
  loading: boolean;
  error: string | null;
}

export const useRepositoryTrends = (timeRange: TimeRange, sortBy: 'date_added' | 'date_posted' = 'date_added'): UseRepositoryTrendsResult => {
  const [trends, setTrends] = useState<TrendMetric[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchTrends = useCallback(async () => {
    setLoading(true);
    setError(null);

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    try {
      const now = new Date();
      const cutoffDate = new Date();
      
      switch (timeRange) {
        case '24h': cutoffDate.setDate(now.getDate() - 1); break;
        case '7d': cutoffDate.setDate(now.getDate() - 7); break;
        case '30d': cutoffDate.setDate(now.getDate() - 30); break;
        case '90d': cutoffDate.setDate(now.getDate() - 90); break;
      }

      const repoTexts: string[] = [];
      let page = 1;
      const pageSize = 50;
      let keepFetching = true;

      while (keepFetching) {
        // Check for abort signal
        if (abortControllerRef.current?.signal.aborted) return;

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

          // Process this repo
          // Use text (description)
          if (repo.text) {
            repoTexts.push(repo.text);
          }
        }
        
        // Prepare next page
        page++;
        
        // Safety break for very large datasets if needed, or if API returns total pages we can check.
        if (page > (response.data.total_pages || 100)) {
            keepFetching = false;
        }
      }

      setTrends(aggregateTrends(repoTexts, { limit: 15 }));

    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error("Failed to fetch repository trends:", err);
        setError("Failed to load trends");
      }
    } finally {
      if (!abortControllerRef.current?.signal.aborted) {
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

  return { trends, loading, error };
};
