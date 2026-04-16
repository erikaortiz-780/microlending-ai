/**
 * queryCache.js — 5-minute in-process cache for Salesforce SOQL results.
 * Keyed by the exact SOQL string. Shared across dashboard and chat endpoints.
 */
const cache = new Map();
const TTL = 5 * 60 * 1000;

export function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > TTL) { cache.delete(key); return null; }
  return entry.data;
}

export function setCached(key, data) {
  cache.set(key, { data, ts: Date.now() });
}

/**
 * runCached(key, fn) — returns cached value if fresh, else calls fn(), caches result.
 * fn must return the query result (or null on error).
 */
export async function runCached(key, fn) {
  const hit = getCached(key);
  if (hit !== null) return hit;
  const result = await fn();
  if (result != null) setCached(key, result);
  return result;
}
