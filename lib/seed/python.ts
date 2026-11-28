import { execFileSync } from "node:child_process";

let pythonMissing = false;

/**
 * What the code prints (stdout + errors), like the Pyodide worker in the browser,
 * using the local python3. Without python3 it warns once and returns "".
 */
export function runPython(code: string): string {
  if (pythonMissing) return "";
  try {
    return execFileSync("python3", ["-I", "-c", code], { encoding: "utf8", timeout: 5_000, stdio: "pipe" });
  } catch (error) {
    const e = error as NodeJS.ErrnoException & { stdout?: string; stderr?: string };
    if (e.code === "ENOENT") {
      pythonMissing = true;
      console.warn("⚠ No encuentro python3: la salida de cada intento va vacía.");
      return "";
    }
    return `${e.stdout ?? ""}${e.stderr ?? ""}`;
  }
}
