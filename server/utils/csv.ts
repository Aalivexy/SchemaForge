import { parse } from "csv-parse/sync";
import { createError } from "h3";
import { z } from "zod";
import { assertUserId } from "./schema";

const userRowSchema = z
  .object({
    id: z.string().transform(assertUserId),
    password: z.string().min(1),
  })
  .strict();

export interface ImportedUserRow {
  id: string;
  password: string;
}

export function parseUserCsv(input: string, adminId: string, maxRows: number) {
  const rows = parse(input, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Array<Record<string, string>>;

  if (rows.length > maxRows) {
    throw createError({
      statusCode: 400,
      message: `CSV 最多允许 ${maxRows} 行`,
    });
  }

  const seen = new Set<string>();

  return rows.map((row, index) => {
    const parsed = userRowSchema.safeParse(row);

    if (!parsed.success) {
      throw createError({
        statusCode: 400,
        message: `CSV 第 ${index + 2} 行格式不合法`,
      });
    }

    if (parsed.data.id === adminId) {
      throw createError({
        statusCode: 400,
        message: "CSV 不允许导入管理员账号",
      });
    }

    if (seen.has(parsed.data.id)) {
      throw createError({
        statusCode: 400,
        message: `CSV 中存在重复 ID：${parsed.data.id}`,
      });
    }

    seen.add(parsed.data.id);
    return parsed.data;
  });
}
