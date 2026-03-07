import { logServerError, toPublicError, writeAuditLog } from "~~/server/utils/audit";
import { deletePlatformUser, findUserById } from "~~/server/utils/db";
import { requireAdmin, requireUserParam } from "~~/server/utils/guards";
import { deleteUserEnvironments } from "~~/server/utils/oracle";

export default defineEventHandler(async (event) => {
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
      message: "管理员账号不允许删除",
    });
  }

  try {
    const deletedEnvironmentCount = await deleteUserEnvironments(targetUserId);
    deletePlatformUser(targetUserId);

    writeAuditLog({
      actorId: actor.id,
      action: "admin.delete-platform-user",
      targetType: "platform-user",
      targetId: targetUserId,
      success: true,
      message:
        deletedEnvironmentCount > 0
          ? `删除 ${deletedEnvironmentCount} 个 Oracle 环境`
          : "无 Oracle 环境",
    });

    return {
      ok: true,
      deletedEnvironmentCount,
    };
  } catch (error) {
    logServerError({
      event,
      actorId: actor.id,
      action: "admin.delete-platform-user",
      targetType: "platform-user",
      targetId: targetUserId,
      message: "删除平台用户失败",
      error,
    });
    throw toPublicError(error, "删除平台用户失败");
  }
});
