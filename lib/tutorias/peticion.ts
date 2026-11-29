// Small helpers for the route handlers of families and office hours (#198).
import type { z } from "zod";

// The same error, from a key and in the language of the request's cookie (#265): use this one for
// new messages, and move the old ones to it zone by zone (lib/i18n/README.md).
export { jsonErrorT } from "@/lib/i18n/servidor";

/** The error body of the whole API: { error: "…" }, with a text that is already written. */
export const jsonError = (message: string, status: number, headers?: HeadersInit) =>
  Response.json({ error: message }, { status, headers });

/** The request's JSON validated with `schema`, or the first problem as a message for a 400. */
export async function readBody<T>(
  request: Request,
  schema: z.ZodType<T>,
  fallback: string,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { ok: false, error: fallback };
  }
  const parsed = schema.safeParse(raw);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, error: parsed.error.issues[0]?.message ?? fallback };
}

/** A positive integer id from the URL, or null. */
export function parseId(text: string): number | null {
  return /^[1-9]\d{0,9}$/.test(text) ? Number(text) : null;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
