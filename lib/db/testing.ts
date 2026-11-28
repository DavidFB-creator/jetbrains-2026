// Test helper: applies the schema to the database in DATABASE_URL
// (":memory:" in vitest.config.ts) and returns the db.
import { pushSQLiteSchema } from "drizzle-kit/api";
import { db, schema } from "@/lib/db";

export async function pushTestSchema() {
  const { apply } = await pushSQLiteSchema(schema, db);
  await apply();
  return { db, schema };
}
