import { useState, useCallback, useEffect, useRef } from 'react';

// Module-level cache — survives tab switches, shared between useDashboard and prefetchDashboard
let _cache = null;
let _cacheTs = 0;
const TTL = 5 * 60 * 1000;

async function fetchDashboardData() {
  const res = await fetch('/api/dashboard/data');
  if (!res.ok) throw new Error(`Server error ${res.status}`);
  const json = await res.json();
  if (json.error) throw new Error(json.error);
  return json;
}

/** Call from App.jsx on mount to warm the cache before the dashboard tab is opened. */
export function prefetchDashboard() {
  if (_cache && Date.now() - _cacheTs < TTL) return; // already fresh
  fetchDashboardData()
    .then((json) => { _cache = json; _cacheTs = Date.now(); })
    .catch(() => {});
}

export function useDashboard() {
  const [data, setData] = useState(_cache);
  const [loading, setLoading] = useState(!_cache);
  const [error, setError] = useState(null);
  const [lastRefreshed, setLastRefreshed] = useState(_cache ? new Date(_cacheTs) : null);
  const backgroundFetching = useRef(false);

  const fetchAndSet = useCallback(async (force = false) => {
    const now = Date.now();
    const isFresh = _cache && (now - _cacheTs) < TTL;

    // Cache hit — return instantly, then refresh in background
    if (!force && isFresh) {
      setData(_cache);
      setLastRefreshed(new Date(_cacheTs));
      setLoading(false);

      if (!backgroundFetching.current) {
        backgroundFetching.current = true;
        fetchDashboardData()
          .then((json) => { _cache = json; _cacheTs = Date.now(); setData(json); setLastRefreshed(new Date()); })
          .catch(() => {})
          .finally(() => { backgroundFetching.current = false; });
      }
      return;
    }

    // Cache miss or forced refresh
    setLoading(true);
    setError(null);
    try {
      const json = await fetchDashboardData();
      _cache = json;
      _cacheTs = Date.now();
      setData(json);
      setLastRefreshed(new Date());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(() => fetchAndSet(true), [fetchAndSet]);

  useEffect(() => { fetchAndSet(false); }, [fetchAndSet]);

  return { data, loading, error, refresh, lastRefreshed };
}
