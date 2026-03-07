import { logServerError, toPublicError, writeAuditLog } from "~~/server/utils/audit";
import { requireRegularUser, requireSchemaParam } from "~~/server/utils/guards";
import { deleteEnvironment, ensureOwnedEnvironment } from "~~/server/utils/oracle";

export default defineEventHandler(async (event) => {
  const user = requireRegularUser(event);
  const schema = requireSchemaParam(event);
  await ensureOwnedEnvironment(user.id, schema);

  try {
    await deleteEnvironment(schema);
    writeAuditLog({
      actorId: user.id,
      action: "env.delete",
      targetType: "oracle-schema",
      targetId: schema,
      success: true,
    });
  } catch (error) {
    logServerError({
      event,
      actorId: user.id,
      action: "env.delete",
      targetType: "oracle-schema",
      targetId: schema,
      message: "删除环境失败",
      error,
    });
    throw toPublicError(error, "删除环境失败");
  }

  return { ok: true };
});
