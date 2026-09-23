import { useState, useEffect, useCallback } from 'react';
import { getRequests } from '@/lib/api';

export function useRequests(endpointId: string) {
  const [requests, setRequests] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [filters, setFilters] = useState<any>({});
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const fetchInitial = useCallback(async () => {
    if (!endpointId) return;
    setLoading(true);
    try {
      const data = await getRequests(endpointId, { ...filters, page: 1 });
      setRequests(data.requests || []);
      setTotal(data.total || 0);
      setHasMore((data.requests?.length || 0) >= 50);
      setPage(1);
      setError(null);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [endpointId, filters]);

  useEffect(() => {
    fetchInitial();
  }, [fetchInitial]);

  const loadMore = useCallback(async () => {
    if (loading || !hasMore || !endpointId) return;
    
    try {
      const nextPage = page + 1;
      const data = await getRequests(endpointId, { ...filters, page: nextPage });
      
      if (data.requests?.length > 0) {
        setRequests(prev => [...prev, ...data.requests]);
        setPage(nextPage);
        setHasMore(data.requests.length >= 50);
      } else {
        setHasMore(false);
      }
    } catch (err: any) {
      console.error('Failed to load more requests', err);
    }
  }, [endpointId, filters, loading, hasMore, page]);

  const addNewRequest = useCallback((req: any) => {
    setRequests(prev => [req, ...prev]);
    setTotal(t => t + 1);
  }, []);

  return { 
    requests, 
    total, 
    loading, 
    error, 
    filters, 
    setFilters, 
    loadMore, 
    hasMore,
    addNewRequest,
    refresh: fetchInitial
  };
}
