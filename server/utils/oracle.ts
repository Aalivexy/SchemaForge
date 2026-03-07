import oracledb from "oracledb";
import { createError } from "h3";
import { generateSchemaName, generateSecret, isOwnedSchema } from "./schema";
import { getAppConfig } from "./config";

interface OracleUserRow {
  USERNAME: string;
  ACCOUNT_STATUS: string;
  CREATED: Date | null;
}

interface OracleSessionRow {
  SID: number;
  "SERIAL#": number;
}

interface UserEnvironment {
  schema: string;
  status: string;
  createdAt: string | null;
  quotaMb: number;
  connectString: string;
  jdbcUrl: string;
}

let oracleClientInitialized = false;
let oracleClientError: Error | null = null;
const environmentCreateLocks = new Map<string, Promise<void>>();

export function initializeOracleClient() {
  if (oracleClientInitialized) {
    return !oracleClientError;
  }

  const config = getAppConfig();
  oracleClientInitialized = true;

  try {
    if (!config.oracle.clientLibDir) {
      throw new Error("ORA_CLIENT_LIB_DIR 未配置，Oracle 11g 必须使用 Thick mode");
    }

    oracledb.initOracleClient({ libDir: config.oracle.clientLibDir });

    if (oracledb.thin) {
      throw new Error("node-oracledb 仍处于 Thin mode，无法连接 Oracle 11g");
    }

    oracleClientError = null;
    return true;
  } catch (error) {
    oracleClientError = error instanceof Error ? error : new Error("Unknown error");
    console.warn(`oracle client init failed: ${oracleClientError.message}`);
    return false;
  }
}

async function withAdminConnection<T>(handler: (connection: oracledb.Connection) => Promise<T>) {
  if (!initializeOracleClient()) {
    throw createError({
      statusCode: 500,
      message: `Oracle Thick mode 不可用：${oracleClientError?.message ?? "未知错误"}`,
    });
  }
  const config = getAppConfig();

  const connection = await oracledb.getConnection({
    user: config.oracle.user,
    password: config.oracle.password,
    connectString: `//${config.oracle.host}:${config.oracle.port}/${config.oracle.service}`,
  });

  try {
    return await handler(connection);
  } finally {
    await connection.close();
  }
}

function assertOracleIdentifier(value: string, label: string) {
  const normalized = value.toUpperCase();

  if (!/^[A-Z][A-Z0-9_$#]*$/.test(normalized)) {
    throw createError({
      statusCode: 500,
      message: `${label} 配置不合法`,
    });
  }

  return normalized;
}

function escapeOraclePassword(password: string) {
  return password.replaceAll('"', '""');
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildConnectionInfo(schema: string, password: string) {
  const config = getAppConfig();
  const connectString = `//${config.oracle.publicHost}:${config.oracle.publicPort}/${config.oracle.publicService}`;

  return {
    schema,
    password,
    connectString,
    jdbcUrl: `jdbc:oracle:thin:@${connectString}`,
  };
}

async function createSchemaWithName(schema: string, password: string) {
  const config = getAppConfig();
  const tablespace = assertOracleIdentifier(config.oracle.tablespace, "ORA_TABLESPACE");
  const tempTablespace = assertOracleIdentifier(
    config.oracle.tempTablespace,
    "ORA_TEMP_TABLESPACE",
  );

  await withAdminConnection(async (connection) => {
    const escapedPassword = escapeOraclePassword(password);

    await connection.execute(`
      CREATE USER ${schema}
      IDENTIFIED BY "${escapedPassword}"
      DEFAULT TABLESPACE ${tablespace}
      TEMPORARY TABLESPACE ${tempTablespace}
      QUOTA ${config.environment.quotaMb}M ON ${tablespace}
      ACCOUNT UNLOCK
    `);

    for (const statement of [
      `GRANT CREATE SESSION TO ${schema}`,
      `GRANT CREATE TABLE TO ${schema}`,
      `GRANT CREATE VIEW TO ${schema}`,
      `GRANT CREATE SEQUENCE TO ${schema}`,
      `GRANT CREATE PROCEDURE TO ${schema}`,
      `GRANT CREATE TRIGGER TO ${schema}`,
      `GRANT CREATE TYPE TO ${schema}`,
      `GRANT CREATE SYNONYM TO ${schema}`,
      `GRANT CREATE CLUSTER TO ${schema}`,
      `GRANT CREATE MATERIALIZED VIEW TO ${schema}`,
    ]) {
      await connection.execute(statement);
    }

    await connection.commit();
  });
}

export async function listUserEnvironments(userId: string): Promise<UserEnvironment[]> {
  const config = getAppConfig();
  const schemaStem = `${config.environment.prefix}${userId.toUpperCase()}\\_`;

  const result = await withAdminConnection(async (connection) => {
    return await connection.execute<OracleUserRow>(
      `
      SELECT username, account_status, created
      FROM dba_users
      WHERE username LIKE :pattern ESCAPE '\\'
      ORDER BY username
    `,
      {
        pattern: `${schemaStem}%`,
      },
      {
        outFormat: oracledb.OUT_FORMAT_OBJECT,
      },
    );
  });

  return (result.rows ?? []).map((row: OracleUserRow) => ({
    schema: row.USERNAME,
    status: row.ACCOUNT_STATUS,
    createdAt: row.CREATED ? row.CREATED.toISOString() : null,
    quotaMb: config.environment.quotaMb,
    connectString: `//${config.oracle.publicHost}:${config.oracle.publicPort}/${config.oracle.publicService}`,
    jdbcUrl: `jdbc:oracle:thin:@//${config.oracle.publicHost}:${config.oracle.publicPort}/${config.oracle.publicService}`,
  }));
}

export async function createEnvironment(userId: string) {
  return withEnvironmentCreateLock(userId, async () => {
    const config = getAppConfig();
    const existing = await listUserEnvironments(userId);

    if (existing.length >= config.environment.maxPerUser) {
      throw createError({
        statusCode: 400,
        message: `最多只能创建 ${config.environment.maxPerUser} 个环境`,
      });
    }

    const existingNames = new Set(existing.map((item: UserEnvironment) => item.schema));
    let schema = "";

    for (let attempt = 0; attempt < 12; attempt += 1) {
      const candidate = generateSchemaName(
        userId,
        config.environment.prefix,
        config.environment.suffixLength,
      );

      if (!existingNames.has(candidate)) {
        schema = candidate;
        break;
      }
    }

    if (!schema) {
      throw createError({
        statusCode: 500,
        message: "无法生成唯一 schema 名称",
      });
    }

    const password = generateSecret(config.environment.passwordLength);
    await createSchemaWithName(schema, password);

    return buildConnectionInfo(schema, password);
  });
}

export async function ensureOwnedEnvironment(userId: string, schema: string) {
  const config = getAppConfig();

  if (!isOwnedSchema(schema, userId, config.environment.prefix)) {
    throw createError({
      statusCode: 403,
      message: "不能操作其他用户的环境",
    });
  }

  const environments = await listUserEnvironments(userId);
  const environment = environments.find((item: UserEnvironment) => item.schema === schema);

  if (!environment) {
    throw createError({
      statusCode: 404,
      message: "环境不存在",
    });
  }

  return environment;
}

export async function deleteEnvironment(schema: string) {
  await withAdminConnection(async (connection) => {
    await dropUserCascade(connection, schema);
  });
}

export async function deleteUserEnvironments(userId: string) {
  const environments = await listUserEnvironments(userId);

  for (const environment of environments) {
    await deleteEnvironment(environment.schema);
  }

  return environments.length;
}

export async function resetEnvironmentPassword(schema: string) {
  const config = getAppConfig();
  const password = generateSecret(config.environment.passwordLength);

  await withAdminConnection(async (connection) => {
    await connection.execute(
      `ALTER USER ${schema} IDENTIFIED BY "${escapeOraclePassword(password)}" ACCOUNT UNLOCK`,
    );
    await connection.commit();
  });

  return buildConnectionInfo(schema, password);
}

export async function recreateEnvironment(schema: string) {
  await deleteEnvironment(schema);
  const config = getAppConfig();
  const password = generateSecret(config.environment.passwordLength);
  await createSchemaWithName(schema, password);

  return buildConnectionInfo(schema, password);
}

async function dropUserCascade(connection: oracledb.Connection, schema: string) {
  await connection.execute(`ALTER USER ${schema} ACCOUNT LOCK`);

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const sessions = await listUserSessions(connection, schema);

    for (const session of sessions) {
      await connection.execute(
        `ALTER SYSTEM KILL SESSION '${session.SID},${session["SERIAL#"]}' IMMEDIATE`,
      );
    }

    if (sessions.length > 0) {
      await sleep(300);
    }

    try {
      await connection.execute(`DROP USER ${schema} CASCADE`);
      await connection.commit();
      return;
    } catch (error) {
      if (!isUserConnectedError(error) || attempt === 3) {
        throw error;
      }
    }
  }
}

async function listUserSessions(connection: oracledb.Connection, schema: string) {
  const result = await connection.execute<OracleSessionRow>(
    `
    SELECT sid, serial#
    FROM v$session
    WHERE username = :schema
  `,
    {
      schema,
    },
    {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
    },
  );

  return result.rows ?? [];
}

function isUserConnectedError(error: unknown) {
  return (
    typeof error === "object" && error !== null && "errorNum" in error && error.errorNum === 1940
  );
}

async function withEnvironmentCreateLock<T>(userId: string, handler: () => Promise<T>) {
  const previous = environmentCreateLocks.get(userId) ?? Promise.resolve();
  const current = previous.catch(() => undefined).then(handler);
  const cleanup = current.then(
    () => undefined,
    () => undefined,
  );

  environmentCreateLocks.set(userId, cleanup);

  try {
    return await current;
  } finally {
    if (environmentCreateLocks.get(userId) === cleanup) {
      environmentCreateLocks.delete(userId);
    }
  }
}
