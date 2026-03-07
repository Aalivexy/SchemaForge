import { z } from "zod";
import { hashPassword } from "~~/server/utils/auth";
import { logServerError, toPublicError, writeAuditLog } from "~~/server/utils/audit";
import { createPlatformUser, findUserById } from "~~/server/utils/db";
import { getAppConfig } from "~~/server/utils/config";
import { requireAdmin } from "~~/server/utils/guards";
import { assertUserId } from "~~/server/utils/schema";
import { parseValidatedBody } from "~~/server/utils/validation";

const createUserSchema = z.object({
  id: z.string().transform(assertUserId),
  password: z.string().min(1, "密码不能为空"),
});

export default defineEventHandler(async (event) => {
  const actor = requireAdmin(event);
  const payload = await parseValidatedBody(event, createUserSchema);
  const config = getAppConfig();

  if (payload.id === config.admin.id) {
    throw createError({
      statusCode: 400,
      message: "管理员账号只能通过环境变量初始化",
    });
  }

  if (findUserById(payload.id)) {
    throw createError({
      statusCode: 409,
      message: "用户已存在",
    });
  }

  try {
    createPlatformUser({
      id: payload.id,
      role: "user",
      passwordHash: hashPassword(payload.password),
    });

    writeAuditLog({
      actorId: actor.id,
      action: "admin.create-platform-user",
      targetType: "platform-user",
      targetId: payload.id,
      success: true,
    });

    return { ok: true };
  } catch (error) {
    logServerError({
      event,
      actorId: actor.id,
      action: "admin.create-platform-user",
      targetType: "platform-user",
      targetId: payload.id,
      message: "创建平台用户失败",
      error,
    });
    throw toPublicError(error, "创建平台用户失败");
  }
});
