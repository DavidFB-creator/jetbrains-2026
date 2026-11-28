import "server-only";
import { mkdirSync } from "node:fs";
import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

/** SQLite file used by the app and by `npm run db:push`. Override with DATABASE_URL (for example in tests). */
export const DATABASE_URL = process.env.DATABASE_URL ?? "file:data/app.db";

function createDb() {
  if (DATABASE_URL === "file:data/app.db") mkdirSync("data", { recursive: true });
  const client = createClient({ url: DATABASE_URL });
  return { client, db: drizzle(client, { schema }) };
}

// Reuse one connection across hot reloads in `next dev`.
const globalForDb = globalThis as unknown as { radarDb?: ReturnType<typeof createDb> };
const instance = (globalForDb.radarDb ??= createDb());

export const db = instance.db;
export const dbClient: Client = instance.client;
export { schema };
