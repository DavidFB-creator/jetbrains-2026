/**
 * Runs on its own before `npm run dev` and `npm start` (predev / prestart), in a couple of seconds:
 *
 * 1. Leaves the app's own copy of Pyodide in public/ (#157), so «Arregla el bug» works offline.
 * 2. Brings the database schema up to date (drizzle-kit push; the schema only grows).
 * 3. If the database has no students, loads one of the saved classes at random
 *    (lib/seed/clases/, scripts/clases.ts) with its dates moved to now.
 *
 *   npm run clase:nueva     # replaces the current data with another saved class, at random
 *
 * CLASE_DEMO=0 skips step 3 (an empty database, for a real class).
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { createClient } from "@libsql/client";
import { pyodideLine } from "./demo-report";
import { runScript, UserError } from "./errores";
import { ensureLocalPyodide } from "./pyodide";
import { bringToNow, copyClass, countStudents, databaseFile, pickClass, savedClasses } from "./clases";

const databaseUrl = process.env.DATABASE_URL ?? "file:data/app.db";

function pushSchema() {
  const res = spawnSync("npx drizzle-kit push", {
    shell: true,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: "utf8",
  });
  if (res.status !== 0) throw new UserError(`Falló «drizzle-kit push» sobre ${databaseUrl}:\n${`${res.stdout}${res.stderr}`.trim()}`);
}

async function students(): Promise<number | null> {
  const client = createClient({ url: databaseUrl });
  try {
    return await countStudents(client);
  } finally {
    client.close();
  }
}

runScript(async () => {
  const pyodide = ensureLocalPyodide();
  console.log(pyodideLine(pyodide));

  const nueva = process.argv.includes("--nueva");
  const loadClass = process.env.CLASE_DEMO !== "0";
  const before = nueva ? null : await students();

  if (!loadClass || (before !== null && before > 0)) {
    pushSchema();
    console.log(
      before && before > 0
        ? `✅ Base de datos ${databaseFile(databaseUrl)}: ${before} alumnos. La mantengo (npm run clase:nueva carga otra).`
        : `✅ Base de datos ${databaseFile(databaseUrl)} lista y vacía (CLASE_DEMO=0).`,
    );
    return;
  }

  const chosen = pickClass(savedClasses());
  copyClass(chosen, databaseFile(databaseUrl));
  pushSchema(); // a class saved before a new column still gets it
  const client = createClient({ url: databaseUrl });
  try {
    const { shiftMs } = await bringToNow(client);
    const n = await countStudents(client);
    const hours = Math.round(shiftMs / 3_600_000);
    console.log(`✅ Clase de demo cargada (${path.basename(chosen, ".db")}): ${n} alumnos, con las fechas movidas ${hours} h hacia ahora.`);
  } finally {
    client.close();
  }
});
