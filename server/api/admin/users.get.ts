import { listPlatformUsers } from "~~/server/utils/db";
import { requireAdmin } from "~~/server/utils/guards";

export default defineEventHandler((event) => {
  requireAdmin(event);

  return {
    users: listPlatformUsers().map((user) => ({
      id: user.id,
      role: user.role,
      createdAt: new Date(user.createdAt).toISOString(),
    })),
  };
});
