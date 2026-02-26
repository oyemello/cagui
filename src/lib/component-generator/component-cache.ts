// lib/component-generator/component-cache.js
// Two-tier cache: process-level LRU (hot) + SQLite (persistent).
// The LRU holds the 30 most recently used compiled components in memory.
// SQLite is the fallback for evicted entries and survives server restarts.

import { LRUCache } from 'lru-cache';
import { saveComponent, getComponentByCacheKey, getComponentById } from './db';

interface CacheEntry { componentId: string; compiledJs: string }

// Process-level LRU — survives across requests within the same server process
const lru = new LRUCache<string, CacheEntry>({
  max: 30,
  // No TTL — generated components are immutable once created
});

/**
 * Look up a component by its cache key.
 * Returns { componentId, compiledJs } or null if not found.
 */
export function getCachedComponent(cacheKey) {
  // Tier 1: LRU
  const hot = lru.get(cacheKey);
  if (hot) return hot;

  // Tier 2: SQLite
  const row = getComponentByCacheKey(cacheKey);
  if (row) {
    const entry = { componentId: row.component_id, compiledJs: row.compiled_js };
    lru.set(cacheKey, entry);
    return entry;
  }

  return null;
}

/**
 * Look up compiled JS by componentId (for serving from /api/component/[id]).
 */
export function getCachedCompiledJs(componentId) {
  // Check LRU values for a matching componentId
  for (const [, value] of lru.entries()) {
    if (value.componentId === componentId) return value.compiledJs;
  }
  // Fall through to SQLite
  const row = getComponentById(componentId);
  return row ? row.compiled_js : null;
}

/**
 * Store a newly generated + compiled component.
 */
export function setCachedComponent({ cacheKey, componentId, sourceCode, compiledJs }) {
  // Write to SQLite first (durable)
  saveComponent({ cacheKey, componentId, sourceCode, compiledJs });
  // Then warm the LRU
  lru.set(cacheKey, { componentId, compiledJs });
}

/**
 * Returns a stable componentId from a cache key.
 * Format: "generated-" + first 8 chars of a simple hash of the cache key.
 */
export function cacheKeyToComponentId(cacheKey) {
  // Simple djb2-style hash — no crypto needed, just needs to be stable
  let hash = 5381;
  for (let i = 0; i < cacheKey.length; i++) {
    hash = ((hash << 5) + hash) ^ cacheKey.charCodeAt(i);
    hash = hash >>> 0; // keep unsigned 32-bit
  }
  return `generated-${hash.toString(16).padStart(8, '0')}`;
}
