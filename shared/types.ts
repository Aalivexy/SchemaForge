export type UserRole = "admin" | "user";

export interface SessionUser {
  id: string;
  role: UserRole;
}

export interface PlatformUser {
  id: string;
  role: UserRole;
  createdAt: string;
}

export interface EnvironmentRecord {
  schema: string;
  status: string;
  createdAt: string | null;
  quotaMb: number;
  connectString: string;
  jdbcUrl: string;
}

export interface EnvironmentSecret {
  schema: string;
  password: string;
  connectString: string;
  jdbcUrl: string;
}

export interface PlatformPasswordReset {
  id: string;
  password: string;
}

export interface CsvImportSummary {
  created: number;
  updated: number;
  total: number;
}
