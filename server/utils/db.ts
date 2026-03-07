import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import Database from "better-sqlite3";
import { desc, eq, lt } from "drizzle-orm";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { auditLogs, sessions, users } from "../database/schema";
import { getAppConfig } from "./config";

type UserRow = typeof users.$inferSelect;

let sqlite: Database.Database | null = null;
let db: BetterSQLite3Database<typeof import("../database/schema")> | null = null;

function initializeDatabaseConnection() {
  if (sqlite && db) {
    return;
  }

  const config = getAppConfig();
  mkdirSync(dirname(config.db.path), { recursive: true });

  sqlite = new Database(config.db.path);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK (role IN ('admin', 'user')),
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_id TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      success INTEGER NOT NULL,
      message TEXT,
      created_at INTEGER NOT NULL
    );
  `);

  db = drizzle(sqlite, {
    schema: {
      auditLogs,
      sessions,
      users,
    },
  });
}

export function getSqlite() {
  initializeDatabaseConnection();
  return sqlite as Database.Database;
}

export function getDb() {
  initializeDatabaseConnection();
  return db as NonNullable<typeof db>;
}

export function cleanupExpiredSessions() {
  const database = getDb();
  database.delete(sessions).where(lt(sessions.expiresAt, Date.now())).run();
}

export function findUserById(id: string) {
  const database = getDb();
  return database.select().from(users).where(eq(users.id, id)).get() ?? null;
}

export function listPlatformUsers() {
  const database = getDb();
  return database.select().from(users).orderBy(desc(users.createdAt)).all();
}

export function upsertUser(record: { id: string; role: "admin" | "user"; passwordHash: string }) {
  const database = getDb();
  const now = Date.now();
  const existing = findUserById(record.id);

  if (existing) {
    database
      .update(users)
      .set({
        role: record.role,
        passwordHash: record.passwordHash,
        updatedAt: now,
      })
      .where(eq(users.id, record.id))
      .run();

    return "updated" as const;
  }

  database
    .insert(users)
    .values({
      id: record.id,
      role: record.role,
      passwordHash: record.passwordHash,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return "created" as const;
}

export function createPlatformUser(record: {
  id: string;
  role: "admin" | "user";
  passwordHash: string;
}) {
  const database = getDb();
  const now = Date.now();

  database
    .insert(users)
    .values({
      id: record.id,
      role: record.role,
      passwordHash: record.passwordHash,
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

export function updatePlatformUser(record: { id: string; passwordHash: string }) {
  const database = getDb();

  database
    .update(users)
    .set({
      passwordHash: record.passwordHash,
      updatedAt: Date.now(),
    })
    .where(eq(users.id, record.id))
    .run();
}

export function updateUserPassword(id: string, passwordHash: string) {
  const database = getDb();
  database
    .update(users)
    .set({
      passwordHash,
      updatedAt: Date.now(),
    })
    .where(eq(users.id, id))
    .run();
}

export function deletePlatformUser(id: string) {
  const database = getDb();
  database.delete(users).where(eq(users.id, id)).run();
}

export function createSession(record: { tokenHash: string; userId: string; expiresAt: number }) {
  const database = getDb();
  database
    .insert(sessions)
    .values({
      tokenHash: record.tokenHash,
      userId: record.userId,
      expiresAt: record.expiresAt,
      createdAt: Date.now(),
    })
    .run();
}

export function deleteSession(tokenHash: string) {
  const database = getDb();
  database.delete(sessions).where(eq(sessions.tokenHash, tokenHash)).run();
}

export function deleteSessionsByUserId(userId: string) {
  const database = getDb();
  database.delete(sessions).where(eq(sessions.userId, userId)).run();
}

export function findSessionUser(tokenHash: string) {
  const database = getDb();

  return (
    database
      .select({
        id: users.id,
        role: users.role,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .innerJoin(users, eq(users.id, sessions.userId))
      .where(eq(sessions.tokenHash, tokenHash))
      .get() ?? null
  );
}

export function insertAuditLog(record: {
  actorId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  success: boolean;
  message?: string | null;
}) {
  const database = getDb();
  database
    .insert(auditLogs)
    .values({
      actorId: record.actorId,
      action: record.action,
      targetType: record.targetType,
      targetId: record.targetId ?? null,
      success: record.success,
      message: record.message ?? null,
      createdAt: Date.now(),
    })
    .run();
}

export function ensureAdminUser(passwordHash: string) {
  const config = getAppConfig();
  const database = getDb();
  const existing = findUserById(config.admin.id);

  if (!existing) {
    database
      .insert(users)
      .values({
        id: config.admin.id,
        role: "admin",
        passwordHash,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      })
      .run();
    return;
  }

  if (existing.role !== "admin") {
    throw new Error(
      `INIT_ADMIN_ID=${config.admin.id} 已存在且不是管理员账号，请更换 INIT_ADMIN_ID 或手动修复数据库中的用户角色`,
    );
  }
}

export type PlatformUserRow = UserRow;
