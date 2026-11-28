/**
 * The teacher code for the scripts that call /api/clase/* (#159): seed:clase --resolver,
 * demo:preparar, carga and eval:calibracion. They send it in the x-profesor-codigo header.
 */
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { PROFESOR_HEADER } from "../lib/profesor/acceso";
import { UserError } from "./errores";

/**
 * --codigo X, or PROFESOR_CODIGO from the environment, or from .env.local (only that variable:
 * the rest of the file, the OpenAI key included, is not loaded). `null` if there is none.
 */
export function scriptProfesorCode(argv: readonly string[] = []): string | null {
  const i = argv.indexOf("--codigo");
  if (i >= 0) {
    const value = argv[i + 1];
    if (!value || value.startsWith("--")) throw new UserError("--codigo necesita el código de profesor (por ejemplo, --codigo 424242).");
    return value.trim();
  }
  const fromEnv = process.env.PROFESOR_CODIGO?.trim();
  if (fromEnv) return fromEnv;
  if (!existsSync(".env.local")) return null;
  return parseEnv(readFileSync(".env.local", "utf8")).PROFESOR_CODIGO?.trim() || null;
}

export const profesorHeaders = (code: string | null): Record<string, string> => (code ? { [PROFESOR_HEADER]: code } : {});

/** For a 401 from /api/clase/*: what to do, instead of a bare status. */
export const MISSING_CODE_HELP =
  "El servidor pide el código de profesor: ponlo en PROFESOR_CODIGO en .env.local (el mismo que usa el servidor) o pásalo con --codigo.";
