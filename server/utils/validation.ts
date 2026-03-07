import type { H3Event } from "h3";
import { createError } from "h3";
import { ZodError, type ZodType } from "zod";

export async function parseValidatedBody<T>(event: H3Event, schema: ZodType<T>) {
  try {
    return schema.parse(await readBody(event));
  } catch (error) {
    if (error instanceof ZodError) {
      const issue = error.issues[0];

      throw createError({
        statusCode: 400,
        message: issue?.message ?? "请求参数不合法",
      });
    }

    throw error;
  }
}
