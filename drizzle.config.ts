import { mkdirSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

const url = process.env.DATABASE_URL ?? "file:data/app.db";
if (url === "file:data/app.db") mkdirSync("data", { recursive: true });

export default defineConfig({
  dialect: "turso",
  schema: "./lib/db/schema.ts",
  dbCredentials: { url },
});
