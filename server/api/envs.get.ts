import { getAppConfig } from "~~/server/utils/config";
import { logServerError, toPublicError } from "~~/server/utils/audit";
import { requireRegularUser } from "~~/server/utils/guards";
import { listUserEnvironments } from "~~/server/utils/oracle";

export default defineEventHandler(async (event) => {
  const user = requireRegularUser(event);
  try {
    return {
      maxPerUser: getAppConfig().environment.maxPerUser,
      environments: await listUserEnvironments(user.id),
    };
  } catch (error) {
    logServerError({
      event,
      actorId: user.id,
      action: "env.list",
      targetType: "oracle-schema",
      message: "查询环境列表失败",
      error,
    });
    throw toPublicError(error, "查询环境列表失败");
  }
});
