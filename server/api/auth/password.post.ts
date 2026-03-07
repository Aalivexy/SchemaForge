import { z } from "zod";
import { createSessionForUser, hashPassword, verifyPassword } from "~~/server/utils/auth";
import { logServerError, toPublicError, writeAuditLog } from "~~/server/utils/audit";
import { deleteSessionsByUserId, findUserById, updateUserPassword } from "~~/server/utils/db";
import { requireSessionUser } from "~~/server/utils/guards";
import { parseValidatedBody } from "~~/server/utils/validation";

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "请输入当前密码"),
  newPassword: z.string().min(6, "新密码至少需要 6 位"),
});

export default defineEventHandler(async (event) => {
  const actor = requireSessionUser(event);
  const payload = await parseValidatedBody(event, changePasswordSchema);
  const user = findUserById(actor.id);

  if (!user) {
    throw createError({
      statusCode: 404,
      message: "用户不存在",
    });
  }

  if (!verifyPassword(payload.currentPassword, user.passwordHash)) {
    writeAuditLog({
      actorId: actor.id,
      action: "auth.change-password",
      targetType: "platform-user",
      targetId: actor.id,
      success: false,
      message: "当前密码错误",
    });

    throw createError({
      statusCode: 400,
      message: "当前密码错误",
    });
  }

  if (payload.currentPassword === payload.newPassword) {
    throw createError({
      statusCode: 400,
      message: "新密码不能与当前密码相同",
    });
  }

  try {
    updateUserPassword(actor.id, hashPassword(payload.newPassword));
    deleteSessionsByUserId(actor.id);
    createSessionForUser(event, actor.id);

    writeAuditLog({
      actorId: actor.id,
      action: "auth.change-password",
      targetType: "platform-user",
      targetId: actor.id,
      success: true,
    });

    return {
      ok: true,
    };
  } catch (error) {
    logServerError({
      event,
      actorId: actor.id,
      action: "auth.change-password",
      targetType: "platform-user",
      targetId: actor.id,
      message: "修改平台密码失败",
      error,
    });
    throw toPublicError(error, "修改平台密码失败");
  }
});
