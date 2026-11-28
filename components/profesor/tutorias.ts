// Office hours, inbox and family links in the teacher's panel (#199): pure helpers.
import type { OfficeHoursStatus, Slot } from "@/lib/tutorias/horario";
import type { InboxMessage } from "@/lib/tutorias/servidor";

export type { InboxMessage, OfficeHoursStatus, Slot };

export const WEEKDAY_NAMES = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

/** The inbox and the header ask at most every 10 s. */
export const INBOX_REFRESH_MS = 10_000;

/** «Lucía» or «La familia de Lucía». */
export function senderLabel(message: Pick<InboxMessage, "from">, name: string): string {
  return message.from === "familia" ? `La familia de ${name}` : name;
}

export function unreadCount(messages: readonly Pick<InboxMessage, "readAt">[]): number {
  return messages.filter((m) => m.readAt === null).length;
}

/** «hoy a las 16:05» or «lun. 30/11 a las 16:05». */
export function formatWhen(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === now.toDateString()) return `hoy a las ${time}`;
  const day = date.toLocaleDateString("es-ES", { weekday: "short", day: "2-digit", month: "2-digit" });
  return `${day} a las ${time}`;
}

/** The API's own message (`{ error }`), as it comes, or `fallback` if there is none. */
export async function apiError(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: unknown };
    return typeof body.error === "string" && body.error.trim() ? body.error : fallback;
  } catch {
    return fallback;
  }
}

/** A new slot to add: the day after the last one, at the same time, or Monday 16:00–17:00. */
export function nextSlot(slots: readonly Slot[]): Slot {
  const last = slots.at(-1);
  if (!last) return { weekday: 1, start: "16:00", end: "17:00" };
  return { weekday: (last.weekday % 7) + 1, start: last.start, end: last.end };
}

// ── Family link ───────────────────────────────────────────────────────────────────────

export type FamilyEntry = { id: string; name: string; hasActiveCode: boolean; createdAt: string | null };

/** «Tiene enlace activo desde hoy a las 10:42» or «Sin enlace». */
export function familyStatus(entry: Pick<FamilyEntry, "hasActiveCode" | "createdAt"> | undefined, now: Date = new Date()): string {
  if (!entry?.hasActiveCode) return "Sin enlace";
  return entry.createdAt ? `Tiene enlace activo desde ${formatWhen(entry.createdAt, now)}` : "Tiene enlace activo";
}

/** The family's link with the class network's address (the one in «Cómo entran»), or this page's. */
export function absoluteUrl(path: string, base: string): string {
  return new URL(path, base).toString();
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The sheet to print for the family: name, QR and code. Everything escaped but the QR (only squares). */
export function familySheetHtml({ name, code, url, qr }: { name: string; code: string; url: string; qr: string }): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Enlace para la familia</title>
<style>
  body { font-family: system-ui, sans-serif; color: #000; margin: 2.5cm; text-align: center; }
  h1 { font-size: 26pt; margin: 0 0 4pt; }
  p { font-size: 13pt; margin: 6pt 0; }
  .qr { width: 7cm; margin: 18pt auto; }
  .qr svg { width: 100%; height: auto; }
  .codigo { font-family: ui-monospace, monospace; font-size: 30pt; font-weight: 700; letter-spacing: 3pt; }
  .url { font-family: ui-monospace, monospace; font-size: 11pt; word-break: break-all; }
</style></head><body>
<p>Radar de clase · Enlace para la familia de</p>
<h1>${escapeHtml(name)}</h1>
<div class="qr">${qr}</div>
<p>Código</p>
<p class="codigo">${escapeHtml(code)}</p>
<p class="url">${escapeHtml(url)}</p>
<p>Con este código veréis lo que ha resuelto y en qué está trabajando. Guardadlo: no se vuelve a enseñar.</p>
</body></html>`;
}
