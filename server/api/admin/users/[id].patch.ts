import { z } from "zod";
import { hashPassword } from "~~/server/utils/auth";
import { logServerError, toPublicError, writeAuditLog } from "~~/server/utils/audit";
import { deleteSessionsByUserId, findUserById, updatePlatformUser } from "~~/server/utils/db";
import { requireAdmin, requireUserParam } from "~~/server/utils/guards";
import { parseValidatedBody } from "~~/server/utils/validation";

const updateUserSchema = z.object({
  password: z.string().min(1, "密码不能为空"),
});

export default defineEventHandler(async (event) => {
  const actor = requireAdmin(event);
  const targetUserId = requireUserParam(event);
  const payload = await parseValidatedBody(event, updateUserSchema);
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
      message: "管理员账号不允许在此处编辑",
    });
  }

  try {
    updatePlatformUser({
      id: targetUserId,
      passwordHash: hashPassword(payload.password),
    });
    deleteSessionsByUserId(targetUserId);

    writeAuditLog({
      actorId: actor.id,
      action: "admin.update-platform-user",
      targetType: "platform-user",
      targetId: targetUserId,
      success: true,
    });

    return { ok: true };
  } catch (error) {
    logServerError({
      event,
      actorId: actor.id,
      action: "admin.update-platform-user",
      targetType: "platform-user",
      targetId: targetUserId,
      message: "更新平台用户失败",
      error,
    });
    throw toPublicError(error, "更新平台用户失败");
  }
});
