import { execFileSync } from "node:child_process";

let pythonMissing = false;

/**
 * `-I` (isolated) ignores the PYTHON* variables, so PYTHONIOENCODING would not work:
 * `-X utf8` forces UTF-8 for stdout and stderr even on a Windows console (#162).
 */
const PYTHON_ARGS = ["-I", "-X", "utf8", "-c"];

/** Line endings as Pyodide gives them: Windows' \r\n would make «the same» output look different. */
export function normalizeOutput(output: string): string {
  return output.replace(/\r\n?/g, "\n");
}

/**
 * What the code prints (stdout + errors), like the Pyodide worker in the browser,
 * using the local python3. Without python3 it warns once and returns "".
 */
export function runPython(code: string): string {
  if (pythonMissing) return "";
  try {
    return normalizeOutput(
      execFileSync("python3", [...PYTHON_ARGS, code], { encoding: "utf8", timeout: 5_000, stdio: "pipe" }),
    );
  } catch (error) {
    const e = error as NodeJS.ErrnoException & { stdout?: string; stderr?: string };
    if (e.code === "ENOENT") {
      pythonMissing = true;
      console.warn("⚠ No encuentro python3: la salida de cada intento va vacía.");
      return "";
    }
    return normalizeOutput(`${e.stdout ?? ""}${e.stderr ?? ""}`);
  }
}
