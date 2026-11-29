/**
 * Classes already simulated, ready to load in a second instead of simulating one with the AI
 * every time (about 100 s). They live in lib/seed/clases/clase-N.db: each is the database that
 * `npm run clases:generar` leaves after a full simulated class (students, attempts, diagnoses,
 * families, messages, mood, raised hands and the class diary).
 *
 * On load, every date moves forward so the class looks like it happened just now («3r intent
 * fallit fa 9 min», hands that lower after 30 minutes…), and the office hours are rewritten so
 * they are open at this moment.
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import type { Client, InStatement } from "@libsql/client";
import { getTableConfig, type SQLiteTable } from "drizzle-orm/sqlite-core";
import * as schema from "../lib/db/schema";
import { demoSlots } from "./demo-familias";

export const CLASES_DIR = path.join("lib", "seed", "clases");

/** The saved classes, sorted: lib/seed/clases/clase-1.db, clase-2.db… */
export function savedClasses(root = process.cwd()): string[] {
  const dir = path.join(root, CLASES_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => /^clase-\d+\.db$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
    .map((f) => path.join(dir, f));
}

/** One of them at random. `random` is there for the tests. */
export function pickClass(classes: readonly string[], random = Math.random): string {
  if (classes.length === 0) throw new Error("No hay clases guardadas en lib/seed/clases/: genera alguna con npm run clases:generar.");
  return classes[Math.min(classes.length - 1, Math.floor(random() * classes.length))];
}

/** The SQLite file of a `file:` DATABASE_URL (the app's default: data/app.db). */
export function databaseFile(databaseUrl = process.env.DATABASE_URL ?? "file:data/app.db"): string {
  if (!databaseUrl.startsWith("file:")) throw new Error(`DATABASE_URL tiene que ser un fichero (file:…), y es «${databaseUrl}».`);
  return databaseUrl.slice("file:".length);
}

/** Every date column of the schema (all are `timestamp_ms`), as [table, column] in SQL. */
export function dateColumns(): [string, string][] {
  const out: [string, string][] = [];
  for (const value of Object.values(schema)) {
    if (!value || typeof value !== "object" || !(Symbol.for("drizzle:IsDrizzleTable") in value)) continue;
    const config = getTableConfig(value as SQLiteTable);
    for (const column of config.columns) {
      if (column.columnType === "SQLiteTimestamp") out.push([config.name, column.name]);
    }
  }
  return out;
}

/**
 * How much to move every date so the newest one ends up `gap` ms before `now`. `newest` is the
 * newest date of the saved class (ms), or null if it has none.
 */
export function shiftFor(newest: number | null, now: number, gap = 60_000): number {
  return newest === null ? 0 : now - gap - newest;
}

/** Copies a saved class over the database file, removing the old one and its journal files. */
export function copyClass(from: string, toFile: string): void {
  mkdirSync(path.dirname(toFile) || ".", { recursive: true });
  for (const suffix of ["", "-journal", "-wal", "-shm"]) rmSync(toFile + suffix, { force: true });
  copyFileSync(from, toFile);
}

/** Moves every date of the loaded class to now and opens the office hours now. */
export async function bringToNow(client: Client, now = new Date()): Promise<{ shiftMs: number }> {
  const columns = dateColumns();
  let newest: number | null = null;
  for (const [table, column] of columns) {
    const res = await client.execute(`select max("${column}") as m from "${table}"`).catch(() => null);
    const m = res?.rows[0]?.m;
    if (typeof m === "number" || typeof m === "bigint") newest = Math.max(newest ?? 0, Number(m));
  }
  const shiftMs = Math.round(shiftFor(newest, now.getTime()));
  const statements: InStatement[] = columns.map(([table, column]) => ({
    sql: `update "${table}" set "${column}" = "${column}" + ? where "${column}" is not null`,
    args: [shiftMs],
  }));
  statements.push({ sql: `delete from "office_hours"`, args: [] });
  for (const slot of demoSlots(now)) {
    statements.push({
      sql: `insert into "office_hours" ("weekday", "start", "end", "created_at") values (?, ?, ?, ?)`,
      args: [slot.weekday, slot.start, slot.end, now.getTime()],
    });
  }
  await client.batch(statements, "write");
  return { shiftMs };
}

/** Students in the database, or null if it can't be read (no file or no table yet). */
export async function countStudents(client: Client): Promise<number | null> {
  try {
    const res = await client.execute(`select count(*) as n from "students"`);
    return Number(res.rows[0].n);
  } catch {
    return null;
  }
}
