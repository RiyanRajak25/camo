// Redis client utility — server-side only
// Uses Upstash Redis (HTTP-based, works on Render.com without TCP port issues)
// Gracefully falls back to no-cache if env vars are missing.
import { Redis } from '@upstash/redis';

let _client: Redis | null = null;

export function getRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    // Not configured — silently skip caching
    return null;
  }

  if (!_client) {
    _client = new Redis({ url, token });
    console.log('[Redis] Upstash client initialized.');
  }

  return _client;
}

/**
 * Generic cache helper.
 * - On cache HIT  → returns cached value immediately (< 5 ms)
 * - On cache MISS → calls fetchFn, stores result, returns it
 * - If Redis is unavailable → calls fetchFn directly (graceful fallback)
 *
 * @param key        Redis key (use colons for namespacing: "route:lat1,lng1:lat2,lng2")
 * @param ttlSeconds Time-to-live in seconds
 * @param fetchFn    Async function to call on cache miss
 */
export async function cacheGetOrSet<T>(
  key: string,
  ttlSeconds: number,
  fetchFn: () => Promise<T>
): Promise<T> {
  const redis = getRedis();

  if (redis) {
    try {
      const cached = await redis.get<T>(key);
      if (cached !== null && cached !== undefined) {
        return cached; // Cache HIT — Upstash auto-deserializes JSON
      }
    } catch (err) {
      console.error('[Redis] GET error (falling back to fetch):', err);
    }
  }

  // Cache MISS or Redis unavailable — fetch from source
  const data = await fetchFn();

  if (redis) {
    try {
      await redis.set(key, data, { ex: ttlSeconds });
    } catch (err) {
      console.error('[Redis] SET error (data still returned):', err);
    }
  }

  return data;
}

/**
 * Delete one or more cache keys (call this when underlying data changes).
 * e.g. after updating a user's FCM token, call: invalidateCache(`fcm:${userId}`)
 */
export async function invalidateCache(...keys: string[]): Promise<void> {
  const redis = getRedis();
  if (!redis || keys.length === 0) return;
  try {
    await redis.del(...keys);
  } catch (err) {
    console.error('[Redis] DEL error:', err);
  }
}
