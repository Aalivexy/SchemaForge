import { z } from "zod";
import { createSessionForUser, verifyPassword } from "~~/server/utils/auth";
import { writeAuditLog } from "~~/server/utils/audit";
import { findUserById } from "~~/server/utils/db";
import {
  assertLoginRateLimit,
  clearFailedLoginAttempts,
  recordFailedLoginAttempt,
} from "~~/server/utils/rate-limit";
import { assertUserId } from "~~/server/utils/schema";
import { parseValidatedBody } from "~~/server/utils/validation";

const loginSchema = z.object({
  id: z.string().transform(assertUserId),
  password: z.string().min(1),
});

export default defineEventHandler(async (event) => {
  const payload = await parseValidatedBody(event, loginSchema);
  try {
    assertLoginRateLimit(event, payload.id);
  } catch (error) {
    writeAuditLog({
      actorId: payload.id,
      action: "auth.login",
      targetType: "platform-user",
      targetId: payload.id,
      success: false,
      message: "登录失败次数过多",
    });
    throw error;
  }

  const user = findUserById(payload.id);

  if (!user || !verifyPassword(payload.password, user.passwordHash)) {
    recordFailedLoginAttempt(event, payload.id);
    writeAuditLog({
      actorId: payload.id,
      action: "auth.login",
      targetType: "platform-user",
      targetId: payload.id,
      success: false,
      message: "账号或密码错误",
    });

    throw createError({
      statusCode: 401,
      message: "账号或密码错误",
    });
  }

  clearFailedLoginAttempts(event, payload.id);
  createSessionForUser(event, user.id);
  writeAuditLog({
    actorId: user.id,
    action: "auth.login",
    targetType: "platform-user",
    targetId: user.id,
    success: true,
  });

  return {
    id: user.id,
    role: user.role,
  };
});
