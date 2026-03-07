import type { H3Event } from "h3";
import { H3Error, createError, getRequestIP, getRequestURL } from "h3";
import { insertAuditLog } from "./db";

function stringifyError(error: unknown) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack ?? null,
    };
  }

  let message = "Unknown error";

  if (typeof error === "string") {
    message = error;
  } else {
    try {
      message = JSON.stringify(error);
    } catch {
      message = String(error);
    }
  }

  return {
    name: "UnknownError",
    message,
    stack: null,
  };
}

export function writeAuditLog(record: {
  actorId: string;
  action: string;
  targetType: string;
  targetId?: string | null;
  success: boolean;
  message?: string | null;
}) {
  try {
    insertAuditLog(record);
  } catch (error) {
    console.error("failed to write audit log", error);
  }
}

export function logServerError(record: {
  event?: H3Event;
  actorId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  message: string;
  error: unknown;
}) {
  const details = stringifyError(record.error);
  const requestPath = record.event ? getRequestURL(record.event).pathname : null;
  const requestIp = record.event ? getRequestIP(record.event, { xForwardedFor: true }) : null;
  const isClientError = record.error instanceof H3Error && record.error.statusCode < 500;

  const logMethod = isClientError ? console.warn : console.error;

  logMethod(record.message, {
    action: record.action,
    actorId: record.actorId ?? "system",
    targetType: record.targetType,
    targetId: record.targetId ?? null,
    requestPath,
    requestIp,
    error: details,
  });

  writeAuditLog({
    actorId: record.actorId ?? "system",
    action: `${record.action}.error`,
    targetType: record.targetType,
    targetId: record.targetId ?? null,
    success: false,
    message: [
      record.message,
      `path=${requestPath ?? "-"}`,
      `ip=${requestIp ?? "-"}`,
      `${details.name}: ${details.message}`.slice(0, 600),
    ].join(" | "),
  });
}

export function toPublicError(error: unknown, fallbackMessage: string, statusCode = 500) {
  if (error instanceof H3Error && error.statusCode < 500) {
    return createError({
      statusCode: error.statusCode,
      message: error.message,
    });
  }

  return createError({
    statusCode,
    message: fallbackMessage,
  });
}
