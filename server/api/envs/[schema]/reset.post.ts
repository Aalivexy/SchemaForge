import { logServerError, toPublicError, writeAuditLog } from "~~/server/utils/audit";
import { requireRegularUser, requireSchemaParam } from "~~/server/utils/guards";
import { ensureOwnedEnvironment, recreateEnvironment } from "~~/server/utils/oracle";

export default defineEventHandler(async (event) => {
  const user = requireRegularUser(event);
  const schema = requireSchemaParam(event);
  await ensureOwnedEnvironment(user.id, schema);

  try {
    const result = await recreateEnvironment(schema);
    writeAuditLog({
      actorId: user.id,
      action: "env.reset",
      targetType: "oracle-schema",
      targetId: schema,
      success: true,
    });
    return result;
  } catch (error) {
    logServerError({
      event,
      actorId: user.id,
      action: "env.reset",
      targetType: "oracle-schema",
      targetId: schema,
      message: "重置环境失败",
      error,
    });
    throw toPublicError(error, "重置环境失败");
  }
});
