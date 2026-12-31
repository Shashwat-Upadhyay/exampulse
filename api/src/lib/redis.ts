import { Redis } from "@upstash/redis/cloudflare";
import type { Env } from "../types/env";

export interface RedisHelper {
  isConfigured: boolean;
  ping: () => Promise<boolean>;
  getJson: <T>(key: string) => Promise<T | null>;
  setJson: <T>(key: string, value: T, ttlSeconds: number) => Promise<void>;
  acquireLock: (key: string, ttlSeconds: number) => Promise<boolean>;
  releaseLock: (key: string) => Promise<void>;
  checkRateLimit: (
    key: string,
    limit: number,
    windowSeconds: number
  ) => Promise<{ allowed: boolean; remaining: number }>;
}

export function createRedisHelper(env: Env): RedisHelper {
  const url = env.UPSTASH_REDIS_REST_URL?.trim();
  const token = env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (
    !url ||
    !token ||
    url.includes("replace.upstash.io") ||
    token === "replace_me"
  ) {
    return {
      isConfigured: false,
      ping: async () => false,
      getJson: async () => null,
      setJson: async () => {},
      acquireLock: async () => true,
      releaseLock: async () => {},
      checkRateLimit: async (_k, limit) => ({
        allowed: true,
        remaining: limit,
      }),
    };
  }

  const redis = new Redis({ url, token });

  return {
    isConfigured: true,
    ping: async () => {
      try {
        const res = await redis.ping();
        return res === "PONG";
      } catch {
        return false;
      }
    },
    getJson: async <T>(key: string): Promise<T | null> => {
      try {
        const val = await redis.get<T>(key);
        return val ?? null;
      } catch {
        return null;
      }
    },
    setJson: async <T>(
      key: string,
      value: T,
      ttlSeconds: number
    ): Promise<void> => {
      try {
        await redis.set(key, value, { ex: ttlSeconds });
      } catch {
        // Cache write failure should not break request flow.
      }
    },
    acquireLock: async (key: string, ttlSeconds: number): Promise<boolean> => {
      try {
        const res = await redis.set(key, "1", { nx: true, ex: ttlSeconds });
        return res === "OK";
      } catch {
        return true;
      }
    },
    releaseLock: async (key: string): Promise<void> => {
      try {
        await redis.del(key);
      } catch {
        // Ignore lock cleanup failure; TTL will expire it.
      }
    },
    checkRateLimit: async (
      key: string,
      limit: number,
      windowSeconds: number
    ) => {
      try {
        const count = await redis.incr(key);
        if (count === 1) {
          await redis.expire(key, windowSeconds);
        }
        return {
          allowed: count <= limit,
          remaining: Math.max(0, limit - count),
        };
      } catch {
        return { allowed: true, remaining: limit };
      }
    },
  };
}
