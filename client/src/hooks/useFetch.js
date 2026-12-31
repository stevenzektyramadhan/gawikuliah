import { useCallback, useEffect, useRef, useState } from 'react';

export function useFetch(fetcher, initialData = null) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState('');
  const fetcherRef = useRef(fetcher);
  const requestIdRef = useRef(0);

  fetcherRef.current = fetcher;

  const refetch = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    try {
      const result = await fetcherRef.current();
      if (reqId === requestIdRef.current) {
        setData(result);
        setHasLoaded(true);
      }
      return result;
    } catch (err) {
      if (reqId === requestIdRef.current) {
        setError(err?.message || 'Gagal memuat data.');
      }
      return null;
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return {
    data,
    setData,
    loading,
    initialLoading: loading && !hasLoaded,
    isRefreshing: loading && hasLoaded,
    hasLoaded,
    error,
    refetch,
  };
}
