import { hashPassword } from "~~/server/utils/auth";
import { logServerError, toPublicError, writeAuditLog } from "~~/server/utils/audit";
import { deleteSessionsByUserId, findUserById, updateUserPassword } from "~~/server/utils/db";
import { requireAdmin, requireUserParam } from "~~/server/utils/guards";
import { generateSecret } from "~~/server/utils/schema";
import { getAppConfig } from "~~/server/utils/config";

export default defineEventHandler((event) => {
  const actor = requireAdmin(event);
  const targetUserId = requireUserParam(event);
  const targetUser = findUserById(targetUserId);

  if (!targetUser) {
    throw createError({
      statusCode: 404,
      message: "用户不存在",
    });
  }

  if (targetUser.role === "admin") {
    throw createError({
      statusCode: 400,
      message: "管理员账号不允许在此处重置",
    });
  }

  try {
    const password = generateSecret(getAppConfig().environment.passwordLength);
    updateUserPassword(targetUser.id, hashPassword(password));
    deleteSessionsByUserId(targetUser.id);

    writeAuditLog({
      actorId: actor.id,
      action: "admin.reset-platform-password",
      targetType: "platform-user",
      targetId: targetUser.id,
      success: true,
    });

    return {
      id: targetUser.id,
      password,
    };
  } catch (error) {
    logServerError({
      event,
      actorId: actor.id,
      action: "admin.reset-platform-password",
      targetType: "platform-user",
      targetId: targetUser.id,
      message: "重置平台用户密码失败",
      error,
    });
    throw toPublicError(error, "重置平台用户密码失败");
  }
});
