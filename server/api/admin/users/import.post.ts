import { hashPassword } from "~~/server/utils/auth";
import { logServerError, toPublicError, writeAuditLog } from "~~/server/utils/audit";
import { parseUserCsv } from "~~/server/utils/csv";
import { getAppConfig } from "~~/server/utils/config";
import { getDb } from "~~/server/utils/db";
import { users } from "~~/server/database/schema";
import { eq } from "drizzle-orm";
import { requireAdmin } from "~~/server/utils/guards";

export default defineEventHandler(async (event) => {
  const actor = requireAdmin(event);
  const config = getAppConfig();
  const parts = await readMultipartFormData(event);
  const file = parts?.find((part) => part.name === "file");

  if (!file?.data) {
    throw createError({
      statusCode: 400,
      message: "请上传 CSV 文件",
    });
  }

  if (file.data.byteLength > config.csv.importMaxBytes) {
    throw createError({
      statusCode: 400,
      message: `CSV 文件不能超过 ${Math.floor(config.csv.importMaxBytes / 1024)}KB`,
    });
  }

  try {
    const rows = parseUserCsv(
      file.data.toString("utf8"),
      config.admin.id,
      config.csv.importMaxRows,
    );
    const database = getDb();

    const summary = database.transaction((tx) => {
      let created = 0;
      let updated = 0;

      for (const row of rows) {
        const existing = tx.select().from(users).where(eq(users.id, row.id)).get();
        const passwordHash = hashPassword(row.password);

        if (existing) {
          tx.update(users)
            .set({
              passwordHash,
              updatedAt: Date.now(),
            })
            .where(eq(users.id, row.id))
            .run();
          updated += 1;
        } else {
          tx.insert(users)
            .values({
              id: row.id,
              role: "user",
              passwordHash,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            })
            .run();
          created += 1;
        }
      }

      return {
        created,
        updated,
        total: rows.length,
      };
    });

    writeAuditLog({
      actorId: actor.id,
      action: "admin.import-users",
      targetType: "platform-user",
      success: true,
      message: `created=${summary.created}, updated=${summary.updated}, total=${summary.total}`,
    });

    return summary;
  } catch (error) {
    logServerError({
      event,
      actorId: actor.id,
      action: "admin.import-users",
      targetType: "platform-user",
      message: "批量导入用户失败",
      error,
    });
    throw toPublicError(error, "导入用户失败");
  }
});
