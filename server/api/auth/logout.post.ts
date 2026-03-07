import { destroySession, getSessionUser } from "~~/server/utils/auth";
import { writeAuditLog } from "~~/server/utils/audit";

export default defineEventHandler((event) => {
  const user = getSessionUser(event);

  if (user) {
    writeAuditLog({
      actorId: user.id,
      action: "auth.logout",
      targetType: "platform-user",
      targetId: user.id,
      success: true,
    });
  }

  destroySession(event);
  return { ok: true };
});
