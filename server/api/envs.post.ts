import { logServerError, toPublicError, writeAuditLog } from "~~/server/utils/audit";
import { requireRegularUser } from "~~/server/utils/guards";
import { createEnvironment } from "~~/server/utils/oracle";

export default defineEventHandler(async (event) => {
  const user = requireRegularUser(event);

  try {
    const result = await createEnvironment(user.id);

    writeAuditLog({
      actorId: user.id,
      action: "env.create",
      targetType: "oracle-schema",
      targetId: result.schema,
      success: true,
    });

    return result;
  } catch (error) {
    logServerError({
      event,
      actorId: user.id,
      action: "env.create",
      targetType: "oracle-schema",
      message: "创建环境失败",
      error,
    });
    throw toPublicError(error, "创建环境失败");
  }
});
