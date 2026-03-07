import { resolve } from "node:path";
import { z } from "zod";

const envSchema = z.object({
  APP_PORT: z.coerce.number().int().positive().default(3000),
  APP_URL: z.string().url().default("http://localhost:3000"),
  APP_SECRET: z.string().min(16),
  APP_COOKIE_SECURE: z.coerce.boolean().optional(),
  INIT_ADMIN_ID: z
    .string()
    .regex(/^[a-z0-9]+$/)
    .default("admin"),
  INIT_ADMIN_PASS: z.string().min(6),
  DB_PATH: z.string().default("./data/schemaforge.db"),
  ORA_HOST: z.string().default("localhost"),
  ORA_PORT: z.coerce.number().int().positive().default(1521),
  ORA_SERVICE: z.string().default("XE"),
  ORA_USER: z.string().default("system"),
  ORA_PASS: z.string().trim().min(1, "ORA_PASS is required"),
  ORA_PUB_HOST: z.string().default("localhost"),
  ORA_PUB_PORT: z.coerce.number().int().positive().default(1521),
  ORA_PUB_SERVICE: z.string().default("XE"),
  ORA_TABLESPACE: z.string().default("USERS"),
  ORA_TEMP_TABLESPACE: z.string().default("TEMP"),
  ORA_CLIENT_LIB_DIR: z.string().optional(),
  AUTH_LOGIN_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(100).default(5),
  AUTH_LOGIN_WINDOW_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(60 * 60 * 1000)
    .default(10 * 60 * 1000),
  CSV_IMPORT_MAX_BYTES: z.coerce
    .number()
    .int()
    .min(1024)
    .max(20 * 1024 * 1024)
    .default(1024 * 1024),
  CSV_IMPORT_MAX_ROWS: z.coerce.number().int().min(1).max(100000).default(2000),
  ENV_PREFIX: z
    .string()
    .regex(/^[A-Z][A-Z0-9_]*$/)
    .default("S"),
  ENV_MAX_PER_USER: z.coerce.number().int().positive().default(4),
  ENV_QUOTA_MB: z.coerce.number().int().positive().default(50),
  ENV_PASS_LEN: z.coerce.number().int().min(8).max(64).default(12),
  ENV_SUFFIX_LEN: z.coerce.number().int().min(2).max(12).default(4),
});

export interface AppConfig {
  app: {
    port: number;
    url: string;
    secret: string;
  };
  admin: {
    id: string;
    password: string;
  };
  auth: {
    loginMaxAttempts: number;
    loginWindowMs: number;
  };
  db: {
    path: string;
  };
  csv: {
    importMaxBytes: number;
    importMaxRows: number;
  };
  oracle: {
    host: string;
    port: number;
    service: string;
    user: string;
    password: string;
    publicHost: string;
    publicPort: number;
    publicService: string;
    tablespace: string;
    tempTablespace: string;
    clientLibDir?: string;
  };
  environment: {
    prefix: string;
    maxPerUser: number;
    quotaMb: number;
    passwordLength: number;
    suffixLength: number;
  };
  session: {
    cookieName: string;
    ttlMs: number;
    secure: boolean;
  };
}

let cachedConfig: AppConfig | null = null;

export function getAppConfig(): AppConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  const env = envSchema.parse(process.env);

  cachedConfig = {
    app: {
      port: env.APP_PORT,
      url: env.APP_URL,
      secret: env.APP_SECRET,
    },
    admin: {
      id: env.INIT_ADMIN_ID,
      password: env.INIT_ADMIN_PASS,
    },
    auth: {
      loginMaxAttempts: env.AUTH_LOGIN_MAX_ATTEMPTS,
      loginWindowMs: env.AUTH_LOGIN_WINDOW_MS,
    },
    db: {
      path: resolve(process.cwd(), env.DB_PATH),
    },
    csv: {
      importMaxBytes: env.CSV_IMPORT_MAX_BYTES,
      importMaxRows: env.CSV_IMPORT_MAX_ROWS,
    },
    oracle: {
      host: env.ORA_HOST,
      port: env.ORA_PORT,
      service: env.ORA_SERVICE,
      user: env.ORA_USER,
      password: env.ORA_PASS,
      publicHost: env.ORA_PUB_HOST,
      publicPort: env.ORA_PUB_PORT,
      publicService: env.ORA_PUB_SERVICE,
      tablespace: env.ORA_TABLESPACE.toUpperCase(),
      tempTablespace: env.ORA_TEMP_TABLESPACE.toUpperCase(),
      clientLibDir: env.ORA_CLIENT_LIB_DIR,
    },
    environment: {
      prefix: env.ENV_PREFIX.toUpperCase(),
      maxPerUser: env.ENV_MAX_PER_USER,
      quotaMb: env.ENV_QUOTA_MB,
      passwordLength: env.ENV_PASS_LEN,
      suffixLength: env.ENV_SUFFIX_LEN,
    },
    session: {
      cookieName: "sf_session",
      ttlMs: 1000 * 60 * 60 * 24 * 14,
      secure: env.APP_COOKIE_SECURE ?? new URL(env.APP_URL).protocol === "https:",
    },
  };

  return cachedConfig;
}
