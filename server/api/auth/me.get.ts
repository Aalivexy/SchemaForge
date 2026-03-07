import { requireSessionUser } from "~~/server/utils/guards";

export default defineEventHandler((event) => {
  return requireSessionUser(event);
});
