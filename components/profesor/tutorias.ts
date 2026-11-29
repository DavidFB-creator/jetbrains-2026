// Office hours, inbox and family links in the teacher's panel (#199): pure helpers.
import type { OfficeHoursStatus, Slot } from "@/lib/tutorias/horario";
import type { InboxMessage } from "@/lib/tutorias/servidor";
import { LOCALE, type Idioma } from "@/lib/i18n/idiomas";
import type { Clave, T } from "@/lib/i18n/tipos";
import { tDe } from "@/lib/i18n/traducir";

export type { InboxMessage, OfficeHoursStatus, Slot };

const ES = tDe("es");

/** Monday to Sunday, to translate with `t` (#273). */
export const WEEKDAY_KEYS: readonly Clave[] = [
  "profesor.tutorias.dia.lunes",
  "profesor.tutorias.dia.martes",
  "profesor.tutorias.dia.miercoles",
  "profesor.tutorias.dia.jueves",
  "profesor.tutorias.dia.viernes",
  "profesor.tutorias.dia.sabado",
  "profesor.tutorias.dia.domingo",
];

/** The inbox and the header ask at most every 10 s. */
export const INBOX_REFRESH_MS = 10_000;

/** «Lucía» or «La familia de Lucía» (in the teacher's language, #273; Spanish by default). */
export function senderLabel(message: Pick<InboxMessage, "from">, name: string, t: T = ES): string {
  return message.from === "familia" ? t("profesor.tutorias.familiaDe", { nombre: name }) : name;
}

export function unreadCount(messages: readonly Pick<InboxMessage, "readAt">[]): number {
  return messages.filter((m) => m.readAt === null).length;
}

/** «hoy a las 16:05» or «lun. 30/11 a las 16:05». */
export function formatWhen(iso: string, now: Date = new Date(), idioma: Idioma = "es"): string {
  const t = tDe(idioma);
  const date = new Date(iso);
  const hora = date.toLocaleTimeString(LOCALE[idioma], { hour: "2-digit", minute: "2-digit" });
  if (date.toDateString() === now.toDateString()) return t("profesor.tutorias.hoyA", { hora });
  const dia = date.toLocaleDateString(LOCALE[idioma], { weekday: "short", day: "2-digit", month: "2-digit" });
  return t("profesor.tutorias.diaA", { dia, hora });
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
export function familyStatus(
  entry: Pick<FamilyEntry, "hasActiveCode" | "createdAt"> | undefined,
  now: Date = new Date(),
  idioma: Idioma = "es",
): string {
  const t = tDe(idioma);
  if (!entry?.hasActiveCode) return t("profesor.tutorias.sinEnlace");
  return entry.createdAt
    ? t("profesor.tutorias.enlaceDesde", { cuando: formatWhen(entry.createdAt, now, idioma) })
    : t("profesor.tutorias.enlaceActivo");
}

/** The family's link with the class network's address (the one in «Cómo entran»), or this page's. */
export function absoluteUrl(path: string, base: string): string {
  return new URL(path, base).toString();
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The sheet to print for the family: name, QR and code. Everything escaped but the QR (only squares). */
export function familySheetHtml({
  name,
  code,
  url,
  qr,
  idioma = "es",
}: {
  name: string;
  code: string;
  url: string;
  qr: string;
  /** The teacher's language (#273); Spanish by default. */
  idioma?: Idioma;
}): string {
  const t = tDe(idioma);
  return `<!doctype html><html lang="${idioma}"><head><meta charset="utf-8"><title>${t("profesor.tutorias.hoja.titulo")}</title>
<style>
  body { font-family: system-ui, sans-serif; color: #000; margin: 2.5cm; text-align: center; }
  h1 { font-size: 26pt; margin: 0 0 4pt; }
  p { font-size: 13pt; margin: 6pt 0; }
  .qr { width: 7cm; margin: 18pt auto; }
  .qr svg { width: 100%; height: auto; }
  .codigo { font-family: ui-monospace, monospace; font-size: 30pt; font-weight: 700; letter-spacing: 3pt; }
  .url { font-family: ui-monospace, monospace; font-size: 11pt; word-break: break-all; }
</style></head><body>
<p>${t("profesor.tutorias.hoja.para")}</p>
<h1>${escapeHtml(name)}</h1>
<div class="qr">${qr}</div>
<p>${t("profesor.tutorias.hoja.codigo")}</p>
<p class="codigo">${escapeHtml(code)}</p>
<p class="url">${escapeHtml(url)}</p>
<p>${t("profesor.tutorias.hoja.texto")}</p>
</body></html>`;
}
