import { initializePlatformAuth } from "../utils/auth";
import { getDb } from "../utils/db";
import { initializeOracleClient } from "../utils/oracle";

export default defineNitroPlugin(() => {
  getDb();
  initializePlatformAuth();
  initializeOracleClient();
});
