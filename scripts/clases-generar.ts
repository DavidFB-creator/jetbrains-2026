/**
 * Regenerates the saved classes that `npm run dev` / `npm start` load (scripts/clases.ts):
 *
 *   npm run clases:generar            # 3 classes: lib/seed/clases/clase-1.db … clase-3.db
 *   npm run clases:generar -- 5       # 5 classes
 *
 * Each one is a full simulated class, made the slow way (about 100 s each, with the real AI):
 * scripts/demo-preparar.ts on a random high port, which leaves data/demo.db. Then the server is
 * stopped and the database is copied. Needs the OpenAI key in .env.local, like the demo.
 *
 * Run it again when the exercises or the seed change: the classes keep the old attempts.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { parsePidFile } from "./demo-report";
import { portBusy } from "./demo-puerto";
import { runScript, UserError } from "./errores";
import { CLASES_DIR } from "./clases";

const ROOT = process.cwd();
const PID_FILE = path.join(ROOT, "data", "demo-server.pid");
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const randomPort = () => 40_000 + Math.floor(Math.random() * 20_000);

async function stopServer(port: number) {
  const pid = existsSync(PID_FILE) ? parsePidFile(readFileSync(PID_FILE, "utf8"))?.pid : undefined;
  if (pid) {
    try {
      process.kill(-pid); // the whole group: next start and its workers
    } catch {
      try {
        process.kill(pid);
      } catch {
        // already gone
      }
    }
  }
  rmSync(PID_FILE, { force: true });
  for (let i = 0; i < 40 && (await portBusy(port)); i++) await sleep(250);
}

runScript(async () => {
  const count = Number(process.argv[2] ?? 3);
  if (!Number.isInteger(count) || count < 1 || count > 10) throw new UserError("Di cuántas clases, de 1 a 10 (por ejemplo: npm run clases:generar -- 3).");
  mkdirSync(path.join(ROOT, CLASES_DIR), { recursive: true });

  for (let i = 1; i <= count; i++) {
    const port = randomPort();
    console.log(`\n▸ Clase ${i} de ${count} (puerto ${port})`);
    const res = spawnSync(process.execPath, [path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs"), "scripts/demo-preparar.ts", "--port", String(port)], {
      cwd: ROOT,
      env: { ...process.env, MODO_DEMO: "1" },
      stdio: "inherit",
    });
    await stopServer(port);
    if (res.status !== 0) throw new UserError(`La clase ${i} no se ha podido preparar: mira el error de arriba.`);
    const to = path.join(ROOT, CLASES_DIR, `clase-${i}.db`);
    copyFileSync(path.join(ROOT, "data", "demo.db"), to);
    console.log(`✅ Guardada en ${path.relative(ROOT, to)}`);
  }
  console.log(`\n✔ ${count} clases guardadas en ${CLASES_DIR}/. Haz commit de ellas.`);
});
