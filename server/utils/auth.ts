import { createHash, randomBytes } from "node:crypto";
import { compareSync, hashSync } from "bcryptjs";
import type { H3Event } from "h3";
import { deleteCookie, getCookie, setCookie } from "h3";
import {
  cleanupExpiredSessions,
  createSession,
  deleteSession,
  ensureAdminUser,
  findSessionUser,
} from "./db";
import { getAppConfig } from "./config";

export function initializePlatformAuth() {
  const config = getAppConfig();
  ensureAdminUser(hashPassword(config.admin.password));
  cleanupExpiredSessions();
}

export function hashPassword(password: string) {
  return hashSync(password, 10);
}

export function verifyPassword(password: string, passwordHash: string) {
  return compareSync(password, passwordHash);
}

export function createSessionForUser(event: H3Event, userId: string) {
  const config = getAppConfig();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = sha256(token);
  const expiresAt = Date.now() + config.session.ttlMs;

  createSession({
    tokenHash,
    userId,
    expiresAt,
  });

  setCookie(event, config.session.cookieName, token, {
    expires: new Date(expiresAt),
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: config.session.secure,
  });
}

export function destroySession(event: H3Event) {
  const config = getAppConfig();
  const token = getCookie(event, config.session.cookieName);

  if (token) {
    deleteSession(sha256(token));
  }

  deleteCookie(event, config.session.cookieName, {
    path: "/",
    sameSite: "lax",
    secure: config.session.secure,
  });
}

export function getSessionUser(event: H3Event) {
  const config = getAppConfig();
  const token = getCookie(event, config.session.cookieName);

  if (!token) {
    return null;
  }

  const sessionUser = findSessionUser(sha256(token));

  if (!sessionUser) {
    destroySession(event);
    return null;
  }

  if (sessionUser.expiresAt < Date.now()) {
    destroySession(event);
    return null;
  }

  return {
    id: sessionUser.id,
    role: sessionUser.role,
  };
}

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
