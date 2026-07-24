import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export function getDb(database?: D1Database) {
  if (!database) {
    throw new Error(
      "A Cloudflare D1 database binding is required before using persistence."
    );
  }

  return drizzle(database, { schema });
}
