/**
 * Evidence of the multi-agent process (criterion 5), from GitHub data (pure: no I/O).
 * scripts/proceso-agentes.ts fetches the data with `gh` and writes docs/proceso-agentes.md.
 */

export type GhComment = { author: string; body: string };
export type GhPr = {
  number: number;
  title: string;
  state: "OPEN" | "MERGED" | "CLOSED";
  roles: string[]; // from `role:*` labels
  comments: GhComment[];
  /** ISO date, only for merged PR. */
  mergedAt?: string | null;
  /** Login of whoever merged it. */
  mergedBy?: string | null;
};
export type GhIssue = { number: number; title: string; state: "OPEN" | "CLOSED"; author: string; roles: string[] };

const REVIEW = /<!--\s*agent-review\s+round=(\d+)[^>]*verdict=(\w+)\s*-->/;
const FIX = /<!--\s*agent-fix\s+round=(\d+)\s*-->/;
/** Issues of the initial backlog are titled «[T01] …»; the rest came up during development. */
const BACKLOG = /^\[T\d+\]/;

export type PrSummary = {
  number: number;
  title: string;
  state: GhPr["state"];
  roles: string[];
  rounds: number;
  approved: boolean;
  changesRounds: number;
  humanComments: number;
  /** First blocking point (🔴) of each round that asked for changes. */
  blocking: string[];
};

/** The first 🔴 point of a review, as one short line. */
export function firstBlocking(body: string): string | null {
  const section = body.split(/^###\s*🔴[^\n]*$/m)[1];
  if (!section) return null;
  const point = section.split(/^###\s/m)[0].split("\n").find((l) => /^\s*-\s+/.test(l));
  if (!point) return null;
  const text = point
    .replace(/^\s*-\s+/, "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 220 ? `${text.slice(0, 219)}…` : text;
}

export function summarizePr(pr: GhPr): PrSummary {
  const reviews = pr.comments.map((c) => c.body.match(REVIEW)).filter((m): m is RegExpMatchArray => m !== null);
  const changes = pr.comments.filter((c) => REVIEW.exec(c.body)?.[2] === "changes");
  const human = pr.comments.filter((c) => !REVIEW.test(c.body) && !FIX.test(c.body));
  return {
    number: pr.number,
    title: pr.title,
    state: pr.state,
    roles: pr.roles,
    rounds: reviews.length,
    approved: reviews.some((m) => m[2] === "approved"),
    changesRounds: changes.length,
    humanComments: human.length,
    blocking: changes.map((c) => firstBlocking(c.body)).filter((b): b is string => b !== null),
  };
}

const ROLES: [string, string][] = [
  ["core", "Base de datos, API de ejercicios e intentos y Diagnosticador"],
  ["alumno", "Pantalla del alumno, Pyodide y Tutor"],
  ["profesor", "Panel del profesor, grupos, explicaciones y «Para mañana»"],
  ["contenido", "Ejercicios, errores típicos, alumnos simulados y evaluación"],
];

export type ProcesoMeta = {
  date: string;
  commits: number;
  /** PR that let the reviewer merge the PR it approves (#56). Merges after it count as «since the reviewer merges». */
  reviewerMergesFrom?: number;
};

/** Merges before and after the reviewer started merging. GitHub only knows the login, not whether it was the agent. */
export function mergeSplit(prs: GhPr[], fromPr: number | undefined) {
  const merged = prs.filter((p) => p.state === "MERGED" && p.mergedAt);
  const from = prs.find((p) => p.number === fromPr)?.mergedAt ?? null;
  const after = from === null ? [] : merged.filter((p) => p.number !== fromPr && p.mergedAt! > from);
  const logins = [...new Set(merged.map((p) => p.mergedBy).filter((l): l is string => Boolean(l)))].sort();
  return { from, before: merged.length - after.length, after: after.length, logins };
}

export function renderProceso(prs: GhPr[], issues: GhIssue[], meta: ProcesoMeta): string {
  const summaries = prs.map(summarizePr).sort((a, b) => a.number - b.number);
  const reviewed = summaries.filter((s) => s.rounds > 0);
  const firstTime = reviewed.filter((s) => s.approved && s.changesRounds === 0);
  const withChanges = summaries.filter((s) => s.changesRounds > 0);
  const totalRounds = summaries.reduce((n, s) => n + s.rounds, 0);
  const humanComments = summaries.reduce((n, s) => n + s.humanComments, 0);
  const merged = summaries.filter((s) => s.state === "MERGED").length;
  const later = issues.filter((i) => !BACKLOG.test(i.title)).sort((a, b) => a.number - b.number);
  const count = (role: string, list: { roles: string[] }[]) => list.filter((x) => x.roles.includes(role)).length;
  const merges = mergeSplit(prs, meta.reviewerMergesFrom);

  const lines: (string | null)[] = [
    "# Proceso con agentes",
    "",
    `Datos sacados de GitHub con \`npm run docs:proceso\` el ${meta.date}.`,
    "",
    "Cuatro agentes de Claude de desarrollo (uno por persona y rol) y un agente revisor trabajan a la vez y se coordinan solo por GitHub: issues con un label de rol, una rama y una PR por issue, una review por ronda con un formato fijo y respuestas del agente con un commit por punto. El reparto:",
    "",
    "- **Agentes de desarrollo**: cogen las issues de su rol, implementan, prueban, abren la PR y responden a cada review con un commit por punto.",
    "- **Agente revisor**: prueba cada PR (checks, `npm ci` desde cero y fusionada en local con `main`), pide cambios, abre issues cuando encuentra problemas y, " +
      (merges.from ? `desde la #${meta.reviewerMergesFrom}, fusiona las PR que aprueba, con permiso de los humanos.` : "con permiso de los humanos, fusiona las PR que aprueba."),
    "- **Humanos**: dirigen y deciden lo importante (contratos entre roles, permisos y prioridades), comentan en las PR y pueden fusionar.",
    "",
    "## En cifras",
    "",
    `- **${summaries.length} PR** (${merged} fusionadas) y **${meta.commits} commits** en \`main\`.`,
    `- **${issues.length} issues**: ${issues.length - later.length} del backlog inicial y **${later.length} abiertas durante el desarrollo**.`,
    `- **${totalRounds} rondas de review** del agente revisor en ${reviewed.length} PR: ${firstTime.length} aprobadas a la primera y **${withChanges.length} con cambios pedidos**.`,
    `- **${humanComments} comentarios humanos** en las PR (además de las reviews y las respuestas de los agentes).`,
    merges.from
      ? `- **Fusiones**: ${merges.before} antes de que el revisor pudiera fusionar (#${meta.reviewerMergesFrom}) y **${merges.after} desde entonces**.` +
        (merges.logins.length === 1
          ? ` GitHub no distingue si fusionó el agente o el humano: el revisor usa la misma cuenta (\`${merges.logins[0]}\`).`
          : ` Cuentas que han fusionado: ${merges.logins.map((l) => `\`${l}\``).join(", ")}.`)
      : null,
    "",
    "## Roles",
    "",
    "| Rol | Qué lleva | PR | Issues |",
    "|---|---|---|---|",
    ...ROLES.map(([role, what]) => `| \`${role}\` | ${what} | ${count(`role:${role}`, prs)} | ${count(`role:${role}`, issues)} |`),
    "| revisor | Prueba cada PR, pide cambios, abre issues y fusiona las que aprueba | — | — |",
    "| humanos | Dirigen, deciden contratos, permisos y prioridades, y comentan | — | — |",
    "",
    "## PR en las que el revisor pidió cambios",
    "",
    withChanges.length === 0 ? "Ninguna todavía." : null,
    ...withChanges.flatMap((s) => [
      `- **#${s.number}** ${s.title} · ${s.rounds} ${s.rounds === 1 ? "ronda" : "rondas"}${s.approved ? " · aprobada" : ""}`,
      ...s.blocking.map((b) => `  - 🔴 ${b}`),
    ]),
    "",
    "## Issues abiertas durante el desarrollo",
    "",
    "No estaban en el backlog inicial: salieron de las reviews, de probar la app y de preparar la demo.",
    "",
    later.length === 0 ? "Ninguna todavía." : null,
    ...later.map((i) => `- **#${i.number}** ${i.title} · ${i.roles.join(", ") || "sin rol"} · ${i.state === "CLOSED" ? "cerrada" : "abierta"} · abierta por \`${i.author}\``),
    "",
    "## Todas las PR",
    "",
    "| PR | Título | Rol | Rondas | Estado |",
    "|---|---|---|---|---|",
    ...summaries.map(
      (s) =>
        `| #${s.number} | ${s.title.replace(/\|/g, "\\|")} | ${s.roles.map((r) => r.replace("role:", "")).join(", ") || "—"} | ${s.rounds || "—"} | ${
          { MERGED: "fusionada", OPEN: "abierta", CLOSED: "cerrada" }[s.state]
        } |`,
    ),
    "",
  ];
  return lines.filter((l) => l !== null).join("\n");
}
