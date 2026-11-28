/**
 * Stops the server that `npm run demo:preparar` left running, the same on Linux, macOS and Windows:
 *
 *   npm run demo:parar
 *
 * Reads data/demo-server.pid and stops that process only if it is still the demo: alive and
 * listening on the saved port. Otherwise it kills nothing and says why. Uses `process.kill`
 * from Node, never the shell's `kill` or `Stop-Process`.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import { listenersFromLsof, listenersFromNetstat, listenersFromSs, parsePidFile, planStop, type StopCheck } from "./demo-report";
import { portBusy } from "./demo-puerto";

// `npm run demo:parar` always runs from the repository root.
const PID_FILE = path.join(process.cwd(), "data", "demo-server.pid");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Signal 0 only checks: ESRCH = it doesn't exist; EPERM = it exists but belongs to someone else. */
function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Runs a program directly (no shell, so no aliases or functions of zsh/bash/PowerShell). `null` if it isn't installed. */
function run(cmd: string, args: string[]): string | null {
  try {
    return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
  } catch (error) {
    const e = error as NodeJS.ErrnoException & { status?: number; stdout?: string };
    if (e.code === "ENOENT") return null;
    // lsof exits with 1 when nothing listens: that is an answer, not a failure.
    return e.stdout ?? "";
  }
}

/** PIDs listening on the port, or `null` if this system has no tool to find out. */
function listenersOn(port: number): number[] | null {
  if (process.platform === "win32") {
    const out = run("netstat", ["-ano"]);
    return out === null ? null : listenersFromNetstat(out, port);
  }
  const lsof = run("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"]);
  if (lsof !== null) return listenersFromLsof(lsof);
  const ss = run("ss", ["-ltnp", "sport", "=", `:${port}`]);
  return ss === null ? null : listenersFromSs(ss);
}

function check(): StopCheck {
  if (!existsSync(PID_FILE)) return { kind: "no-file" };
  const pidFile = parsePidFile(readFileSync(PID_FILE, "utf8"));
  if (!pidFile) return { kind: "invalid-file" };
  const alive = isAlive(pidFile.pid);
  const listeners = alive && pidFile.port !== null ? listenersOn(pidFile.port) : [];
  return { kind: "checked", pidFile, alive, listeners };
}

async function main() {
  const state = check();
  const plan = planStop(state);
  console.log(`${plan.kill || plan.exitCode === 0 ? "▸" : "✘"} ${plan.message}`);

  if (plan.kill && state.kind === "checked") {
    const { pid, port } = state.pidFile;
    try {
      process.kill(pid); // SIGTERM; on Windows Node ends the process directly
    } catch (error) {
      console.error(`✘ No he podido parar el proceso ${pid}: ${(error as Error).message}`);
      process.exitCode = 1;
      return;
    }
    // Waits up to 10 s; after 5 s, on macOS and Linux, SIGKILL.
    for (let i = 0; i < 50 && isAlive(pid); i++) {
      if (i === 25 && process.platform !== "win32") process.kill(pid, "SIGKILL");
      await sleep(200);
    }
    if (isAlive(pid)) {
      console.error(`✘ El proceso ${pid} sigue vivo después de 10 s. No borro el .pid.`);
      process.exitCode = 1;
      return;
    }
    const free = port !== null && !(await portBusy(port));
    console.log(free ? `✔ Demo parada: el puerto ${port} está libre.` : `✔ Demo parada, pero el puerto ${port} sigue ocupado por otro proceso.`);
  }

  if (plan.removePidFile) rmSync(PID_FILE, { force: true });
  process.exitCode = plan.exitCode;
}

main().catch((error) => {
  console.error(`✘ ${(error as Error).message}`);
  process.exit(1);
});
