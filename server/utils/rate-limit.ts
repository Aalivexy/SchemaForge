import type { H3Event } from "h3";
import { createError, getRequestIP } from "h3";
import { getAppConfig } from "./config";

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const loginAttempts = new Map<string, RateLimitEntry>();

function cleanupExpiredEntries(now: number) {
  for (const [key, entry] of loginAttempts.entries()) {
    if (entry.resetAt <= now) {
      loginAttempts.delete(key);
    }
  }
}

function getLoginRateLimitKey(event: H3Event, userId: string) {
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? "unknown";
  return `${ip}:${userId}`;
}

export function assertLoginRateLimit(event: H3Event, userId: string) {
  const config = getAppConfig();
  const now = Date.now();
  cleanupExpiredEntries(now);

  const key = getLoginRateLimitKey(event, userId);
  const entry = loginAttempts.get(key);

  if (entry && entry.resetAt > now && entry.count >= config.auth.loginMaxAttempts) {
    throw createError({
      statusCode: 429,
      message: "登录失败次数过多，请稍后再试",
    });
  }
}

export function recordFailedLoginAttempt(event: H3Event, userId: string) {
  const config = getAppConfig();
  const now = Date.now();
  const key = getLoginRateLimitKey(event, userId);
  const entry = loginAttempts.get(key);

  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(key, {
      count: 1,
      resetAt: now + config.auth.loginWindowMs,
    });
    return;
  }

  entry.count += 1;
  loginAttempts.set(key, entry);
}

export function clearFailedLoginAttempts(event: H3Event, userId: string) {
  loginAttempts.delete(getLoginRateLimitKey(event, userId));
}
