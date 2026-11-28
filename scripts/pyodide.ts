/**
 * The copy of Pyodide the app serves itself (#157), so «Arregla el bug» works without internet.
 * Copies only the core (PYODIDE_CORE_FILES) from the npm package pyodide@<PYODIDE_VERSION>,
 * fixed in package.json, to public/pyodide/v<version>/full/. Nothing is downloaded from loose
 * URLs and nothing goes into git (public/pyodide/ is in .gitignore).
 */
import { cpSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { PYODIDE_CORE_FILES, PYODIDE_LOCAL_PATH, PYODIDE_VERSION } from "../lib/pyodide/protocol";
import type { LocalPyodide } from "./demo-report";

/**
 * Leaves the local copy ready, copying only what is missing or changed. Keeps the files' dates,
 * so demo:preparar doesn't think the build is out of date because of them.
 */
export function ensureLocalPyodide(root = process.cwd()): LocalPyodide {
  const source = path.join(root, "node_modules", "pyodide");
  const target = path.join(root, "public", ...PYODIDE_LOCAL_PATH.split("/").filter(Boolean));
  const pkg = path.join(source, "package.json");
  if (!existsSync(pkg)) return { ok: false, reason: "falta node_modules/pyodide (ejecuta npm install)" };
  const { version } = JSON.parse(readFileSync(pkg, "utf8")) as { version: string };
  if (version !== PYODIDE_VERSION) {
    return { ok: false, reason: `node_modules/pyodide es la ${version} y la app usa la ${PYODIDE_VERSION} (ejecuta npm install)` };
  }
  mkdirSync(target, { recursive: true });
  let bytes = 0;
  let copied = 0;
  for (const file of PYODIDE_CORE_FILES) {
    const from = path.join(source, file);
    const to = path.join(target, file);
    if (!existsSync(from)) return { ok: false, reason: `falta ${file} en node_modules/pyodide` };
    const size = statSync(from).size;
    if (!existsSync(to) || statSync(to).size !== size) {
      cpSync(from, to, { preserveTimestamps: true });
      copied++;
    }
    bytes += size;
  }
  return { ok: true, dir: path.relative(root, target).split(path.sep).join("/"), bytes, copied };
}
