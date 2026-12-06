import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

let cachedDb: PostgresJsDatabase<typeof schema> | null = null;
let cachedClient: ReturnType<typeof postgres> | null = null;

/**
 * Returns a Drizzle PostgreSQL client if DATABASE_URL is configured.
 * Returns null without throwing so marketing pages and demo workspace routes
 * operate seamlessly even without an active PostgreSQL instance.
 */
export function getDb(): PostgresJsDatabase<typeof schema> | null {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    return null;
  }

  if (cachedDb) {
    return cachedDb;
  }

  try {
    cachedClient = postgres(connectionString, {
      max: 5,
      idle_timeout: 20,
      connect_timeout: 5,
    });
    cachedDb = drizzle(cachedClient, { schema });
    return cachedDb;
  } catch {
    return null;
  }
}

export { schema };
