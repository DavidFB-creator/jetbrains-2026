/**
 * Families and office hours in the demo (#202). After the simulated class, demo:preparar leaves:
 *
 * - an office-hours timetable that includes the time of the demo (today, from an hour before
 *   until three hours after), plus two weekly slots so it looks like a real one;
 * - two messages to the teacher: Marta Soler's, unread, and Hugo Medina's family's, answered;
 * - a family code for Hugo Medina, the scripted student, and a check of /api/familia/resumen.
 *
 * Everything goes through the API, like the seed: the same routes the app uses.
 */
import { describeSlots, sortSlots, type Slot } from "../lib/tutorias/horario";

export const FAMILY_STUDENT = "Hugo Medina";
export const UNREAD_STUDENT = "Marta Soler";

export const MESSAGES = {
  /** Marta is stuck in «La hucha de diez días» printing the word «total» (lib/seed/plan.ts, ATASCADOS). */
  student: "Profe, en «La hucha de diez días» me sale la palabra «total» en vez del número. ¿Me lo miras mañana?",
  family: "Hola, profe. Hugo nos ha contado en casa lo de la cuenta atrás. ¿Podemos ayudarle en algo?",
  reply:
    "¡Gracias por escribir! Ya lo ha resuelto. Si queréis, haced una cuenta atrás en voz alta y preguntadle cuál es el último número que decís.",
};

const hhmm = (h: number, m = 0) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;

/**
 * The demo timetable: today from the hour before now until three hours after (up to 23:59, a
 * slot can't cross midnight), and Monday and Wednesday from 16:00 to 17:00, unless today is one
 * of them. In the server's local time, like the timetable itself (lib/tutorias/horario.ts).
 */
export function demoSlots(now: Date): Slot[] {
  const today = now.getDay() || 7;
  const start = hhmm(Math.max(0, now.getHours() - 1));
  const end = now.getHours() + 3 >= 24 ? "23:59" : hhmm(now.getHours() + 3);
  const weekly = [1, 3].filter((day) => day !== today).map((weekday) => ({ weekday, start: "16:00", end: "17:00" }));
  return sortSlots([...weekly, { weekday: today, start, end }]);
}

export type FamiliesResult = {
  slots: Slot[];
  openNow: boolean;
  code: string;
  url: string;
  summary: { solved: number; working: number; ms: number };
  leaked: string[];
};

/** What to print. «leaked»: words that must never reach a family and did. */
export function familiesSummary(r: FamiliesResult, base: string): { lines: string[]; ok: boolean } {
  const ok = r.openNow && r.leaked.length === 0;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  return {
    ok,
    lines: [
      `${r.openNow ? "✅" : "❌"} Horario de tutorías: ${describeSlots(r.slots)}${r.openNow ? " (abierto ahora)" : " (¡cerrado ahora!)"}`,
      `✅ Mensajes al profe: uno de ${UNREAD_STUDENT}, sin leer, y uno de la familia de ${FAMILY_STUDENT}, contestado`,
      `${r.leaked.length === 0 ? "✅" : "❌"} Resumen de la familia de ${FAMILY_STUDENT} (/api/familia/resumen): ${plural(r.summary.solved, "entendido", "entendidos")} y ${plural(r.summary.working, "en marcha", "en marcha")}, en ${r.summary.ms} ms${r.leaked.length ? ` · ¡incluye ${r.leaked.join(", ")}!` : ", sin diagnósticos ni soluciones"}`,
      `   Familia:  ${base}${r.url}   · código de familia (${FAMILY_STUDENT}): ${r.code}`,
    ],
  };
}

/** The `familia` cookie from a POST /api/familia/entrar, as a Cookie header. */
export function familyCookie(setCookies: readonly string[]): string | null {
  const found = setCookies.find((c) => c.startsWith("familia="));
  return found ? found.split(";")[0] : null;
}

/** Words that would mean the family's summary carries something it never should. */
export const FORBIDDEN = ["category", "solution", "hints", "targetMisconception", "range_includes_end", "off_by_one"];

/**
 * Leaves timetable, messages and the family code in the running demo. `teacher` are the headers
 * with the teacher code. Throws an Error with the step that failed.
 */
export async function prepareFamilies(base: string, teacher: Record<string, string>, now = new Date()): Promise<FamiliesResult> {
  const json = { "content-type": "application/json" };
  async function call(what: string, path: string, init: RequestInit = {}): Promise<Response> {
    const res = await fetch(`${base}${path}`, init);
    if (!res.ok) throw new Error(`${what}: ${path} respondió ${res.status} ${await res.text().catch(() => "")}`.trim());
    return res;
  }

  const slots = demoSlots(now);
  const horario = (await (
    await call("Horario", "/api/clase/tutorias/horario", { method: "PUT", headers: { ...teacher, ...json }, body: JSON.stringify({ slots }) })
  ).json()) as { openNow: boolean };

  const { students } = (await (await call("Alumnos", "/api/clase/familias", { headers: teacher })).json()) as {
    students: { id: string; name: string }[];
  };
  const idOf = (name: string) => {
    const student = students.find((s) => s.name === name);
    if (!student) throw new Error(`No encuentro a ${name} en la clase: ¿ha terminado el seed?`);
    return student.id;
  };

  const { code, url } = (await (await call("Código de familia", `/api/clase/familias/${idOf(FAMILY_STUDENT)}`, { method: "POST", headers: teacher })).json()) as {
    code: string;
    url: string;
  };
  const entrar = await call("Entrar como familia", "/api/familia/entrar", { method: "POST", headers: json, body: JSON.stringify({ codigo: code }) });
  const cookie = familyCookie(entrar.headers.getSetCookie());
  if (!cookie) throw new Error("Entrar como familia: no ha llegado la cookie familia");

  const { id: familyMessage } = (await (
    await call("Mensaje de la familia", "/api/tutorias/mensajes", { method: "POST", headers: { ...json, cookie }, body: JSON.stringify({ body: MESSAGES.family }) })
  ).json()) as { id: number };
  await call("Respuesta del profe", `/api/clase/tutorias/mensajes/${familyMessage}/respuesta`, {
    method: "POST",
    headers: { ...teacher, ...json },
    body: JSON.stringify({ reply: MESSAGES.reply }),
  });
  await call("Mensaje de un alumno", "/api/tutorias/mensajes", {
    method: "POST",
    headers: { ...json, cookie: `studentId=${idOf(UNREAD_STUDENT)}` },
    body: JSON.stringify({ body: MESSAGES.student }),
  });

  const started = performance.now();
  const resumen = await call("Resumen de la familia", "/api/familia/resumen", { headers: { cookie } });
  const text = await resumen.text();
  const ms = Math.round(performance.now() - started);
  const data = JSON.parse(text) as { solved: unknown[]; working: unknown[] };
  const others = students.filter((s) => s.name !== FAMILY_STUDENT).map((s) => s.name);

  return {
    slots,
    openNow: horario.openNow,
    code,
    url,
    summary: { solved: data.solved.length, working: data.working.length, ms },
    leaked: [...FORBIDDEN, ...others].filter((word) => text.includes(word)),
  };
}
