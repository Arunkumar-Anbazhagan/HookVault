import { useState, useEffect, useCallback } from 'react';
import { getEndpoint } from '@/lib/api';

export function useEndpoint(id: string) {
  const [endpoint, setEndpoint] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchEndpoint = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const data = await getEndpoint(id);
      setEndpoint(data);
      setError(null);
    } catch (err: any) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchEndpoint();
  }, [fetchEndpoint]);

  return { endpoint, loading, error, refresh: fetchEndpoint, setEndpoint };
}
