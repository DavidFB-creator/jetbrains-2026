/**
 * What happened in the multi-agent process (#128), from GitHub data (pure: no I/O):
 * a comparison per agent, the problems found while reviewing or testing, and the times
 * the humans stepped in. scripts/proceso-agentes.ts fetches the data.
 */

export type TimedComment = { author: string; body: string; createdAt: string };
export type HistoriaPr = { number: number; title: string; state: string; roles: string[]; commits: number; comments: TimedComment[] };
export type HistoriaIssue = {
  number: number;
  title: string;
  state: string;
  author: string;
  roles: string[];
  body: string;
  comments?: TimedComment[];
};
export type LabelEvent = { number: number; event: "labeled" | "unlabeled"; label: string; actor: string; createdAt: string; isPr: boolean };
/** Origin worked out from the text the issue quotes: `git log -S` gives the commit, and GitHub its PR. */
export type QuotedOrigin = { issue: number; pr: number; file: string; quote: string };

export const AGENT_ROLES = ["core", "alumno", "profesor", "contenido"] as const;
const REVIEW_CHANGES = /<!--\s*agent-review\b[^>]*verdict=changes/;
const FIX = /<!--\s*agent-fix\b/;
const BACKLOG = /^\[T\d+\]/;
/** Tags of issues that report a problem (not a new feature or document). */
const PROBLEM_TAG = /^\[(FIX|UX|PEDAGOGÍA)\]/;

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Minutes from each «changes requested» review to the next `agent-fix` answer in the same PR. */
export function responseMinutes(comments: readonly TimedComment[]): number[] {
  const sorted = [...comments].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const out: number[] = [];
  sorted.forEach((c, i) => {
    if (!REVIEW_CHANGES.test(c.body)) return;
    const answer = sorted.slice(i + 1).find((d) => FIX.test(d.body));
    if (answer) out.push((Date.parse(answer.createdAt) - Date.parse(c.createdAt)) / 60_000);
  });
  return out;
}

export type AgentStats = {
  role: string;
  prs: number;
  merged: number;
  rounds: number;
  withChanges: number;
  meanResponseMin: number | null;
  responses: number;
  commitsPerPr: number | null;
  /** Issue tags of the role, most frequent first: «[DOCS] 6». Backlog issues count as «backlog». */
  tags: [string, number][];
};

export function agentStats(prs: readonly HistoriaPr[], issues: readonly HistoriaIssue[]): AgentStats[] {
  return AGENT_ROLES.map((role) => {
    const own = prs.filter((p) => p.roles.includes(`role:${role}`));
    const reviews = own.flatMap((p) => p.comments.filter((c) => /<!--\s*agent-review\b/.test(c.body)));
    const responses = own.flatMap((p) => responseMinutes(p.comments));
    const tags = new Map<string, number>();
    for (const i of issues.filter((i) => i.roles.includes(`role:${role}`))) {
      const tag = BACKLOG.test(i.title) ? "backlog" : (i.title.match(/^\[([^\]]+)\]/)?.[1] ?? "sin etiqueta");
      tags.set(tag, (tags.get(tag) ?? 0) + 1);
    }
    return {
      role,
      prs: own.length,
      merged: own.filter((p) => p.state === "MERGED").length,
      rounds: reviews.length,
      withChanges: own.filter((p) => p.comments.some((c) => REVIEW_CHANGES.test(c.body))).length,
      meanResponseMin: mean(responses),
      responses: responses.length,
      commitsPerPr: mean(own.map((p) => p.commits)),
      tags: [...tags].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    };
  });
}

/**
 * «explícito» and «por el texto citado» are confirmed origins. «citada» is only a mention: the
 * issue cites an earlier PR, which may be the origin or just context (#132 R1-1: #134 cites #92
 * as a precedent). The report keeps them apart.
 */
export type Origin = { pr: number; how: "explícito" | "citada" | "por el texto citado" };
export const isConfirmed = (o: Origin | null) => o !== null && o.how !== "citada";

/**
 * Explicit phrases: «R1-1 de la review de #125», «Lo encontró `contenido` en la #120»,
 * «sale de la #44», «salió de la #44», «al probar la #57».
 */
const EXPLICIT = [
  /review de (?:la )?#(\d+)/i,
  /lo encontr[óo][^.\n]{0,80}?#(\d+)/i,
  /sal(?:e|i[óo]) de (?:la )?#(\d+)/i,
  /al probar (?:la )?#(\d+)/i,
];

/**
 * Where a problem issue came from. Explicit phrase first; else the first earlier PR the issue
 * cites; else the PR that wrote the text the issue quotes (`QuotedOrigin`). Null if none.
 */
export function findOrigin(issue: HistoriaIssue, prNumbers: ReadonlySet<number>, quoted: readonly QuotedOrigin[]): Origin | null {
  for (const re of EXPLICIT) {
    const n = Number(issue.body.match(re)?.[1]);
    if (prNumbers.has(n)) return { pr: n, how: "explícito" };
  }
  const cited = [...issue.body.matchAll(/#(\d+)/g)].map((m) => Number(m[1])).find((n) => prNumbers.has(n) && n < issue.number);
  if (cited !== undefined) return { pr: cited, how: "citada" };
  const q = quoted.find((o) => o.issue === issue.number);
  return q ? { pr: q.pr, how: "por el texto citado" } : null;
}

export type Finding = { issue: HistoriaIssue; origin: Origin | null };

/**
 * Problem issues ([FIX], [UX], [PEDAGOGÍA]) plus any issue with an explicit origin. [A11Y] only
 * with an explicit origin: those are planned passes, not something found in a PR (#132 R1-1).
 */
export function findings(issues: readonly HistoriaIssue[], prNumbers: ReadonlySet<number>, quoted: readonly QuotedOrigin[]): Finding[] {
  return issues
    .filter((i) => !BACKLOG.test(i.title))
    .map((issue) => ({ issue, origin: findOrigin(issue, prNumbers, quoted) }))
    .filter(({ issue, origin }) => PROBLEM_TAG.test(issue.title) || origin?.how === "explícito")
    .sort((a, b) => a.issue.number - b.issue.number);
}

export type LabelStory = { number: number; isPr: boolean; label: string; added: LabelEvent; removed: LabelEvent | null };

/** Each time `needs-human` or `manual` was put on an issue or PR, and when (and by whom) it was taken off. */
export function labelStories(events: readonly LabelEvent[], labels: readonly string[] = ["needs-human", "manual"]): LabelStory[] {
  const sorted = [...events].filter((e) => labels.includes(e.label)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const stories: LabelStory[] = [];
  for (const e of sorted) {
    if (e.event === "labeled") stories.push({ number: e.number, isPr: e.isPr, label: e.label, added: e, removed: null });
    else {
      const open = stories.find((s) => s.number === e.number && s.label === e.label && s.removed === null);
      if (open) open.removed = e;
    }
  }
  return stories;
}

/** The heading («## …») or first line of the last comment up to `until`: how GitHub records the decision. */
export function resolutionOf(comments: readonly TimedComment[], until: string): string | null {
  const last = [...comments].filter((c) => c.createdAt <= until).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).at(-1);
  if (!last) return null;
  const lines = last.body.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("<!--"));
  const heading = lines.find((l) => l.startsWith("#"))?.replace(/^#+\s*/, "") ?? lines[0];
  return heading ? heading.replace(/\*\*/g, "").slice(0, 160) : null;
}

const fmtMin = (m: number | null) => (m === null ? "—" : m < 90 ? `${Math.round(m)} min` : `${(m / 60).toFixed(1).replace(".", ",")} h`);
const fmt1 = (n: number | null) => (n === null ? "—" : n.toFixed(1).replace(".", ","));
const hhmm = (iso: string) => iso.slice(11, 16);
const clean = (s: string) => s.replace(/\|/g, "\\|");

export function renderHistoria(input: {
  prs: readonly HistoriaPr[];
  issues: readonly HistoriaIssue[];
  events: readonly LabelEvent[];
  quoted: readonly QuotedOrigin[];
}): string[] {
  const stats = agentStats(input.prs, input.issues);
  const prNumbers = new Set(input.prs.map((p) => p.number));
  const found = findings(input.issues, prNumbers, input.quoted);
  const confirmed = found.filter((f) => isConfirmed(f.origin));
  const mentioned = found.filter((f) => f.origin?.how === "citada");
  const without = found.filter((f) => !f.origin);
  const stories = labelStories(input.events);
  const stateOf = (n: number) => input.issues.find((i) => i.number === n)?.state ?? input.prs.find((p) => p.number === n)?.state ?? "?";
  const resolutionText = (s: LabelStory) => {
    if (!s.removed) return "—";
    // A minute of margin: the comment and the label change are usually saved together.
    const until = new Date(Date.parse(s.removed.createdAt) + 60_000).toISOString();
    const r = resolutionOf(input.issues.find((i) => i.number === s.number)?.comments ?? [], until);
    return r ? clean(r) : "sin datos en el repositorio";
  };
  const titleOf = (n: number) => input.issues.find((i) => i.number === n)?.title ?? input.prs.find((p) => p.number === n)?.title ?? "";

  return [
    "## Comparativa por agente",
    "",
    "Cada rol lo lleva un agente de desarrollo. «Respuesta»: tiempo medio desde una review con cambios pedidos hasta el comentario `agent-fix` del agente en la misma PR. Son números, no notas: dependen sobre todo del tipo de issues de cada rol (última columna).",
    "",
    "| Agente | PR (fusionadas) | Rondas de review | PR con cambios pedidos | Respuesta a los cambios | Commits por PR | Sus issues, por tipo |",
    "|---|---|---|---|---|---|---|",
    ...stats.map(
      (s) =>
        `| \`${s.role}\` | ${s.prs} (${s.merged}) | ${s.rounds} | ${s.withChanges} | ${s.responses ? `${fmtMin(s.meanResponseMin)} (${s.responses})` : "—"} | ${fmt1(s.commitsPerPr)} | ${s.tags.map(([t, n]) => `${t} ${n}`).join(", ")} |`,
    ),
    "",
    "## Problemas encontrados al revisar o probar",
    "",
    "Issues que informan de un problema (`[FIX]`, `[UX]`, `[PEDAGOGÍA]`) o que dicen de qué review salen. Quién la abrió es la cuenta de GitHub: el revisor y su humano comparten cuenta, así que no se distingue si la abrió el agente o la persona.",
    "",
    "### Con origen confirmado",
    "",
    "«Explícito»: la issue lo dice («R1-1 de la review de #N», «lo encontró … en la #N», «salió de la #N»). «Por el texto citado»: la issue cita un texto y `git log -S` da la PR que lo escribió.",
    "",
    confirmed.length ? "| Issue | De la PR | Cómo se sabe | Qué era | Abierta por | Estado |" : "Ninguna todavía.",
    confirmed.length ? "|---|---|---|---|---|---|" : null,
    ...confirmed.map(
      (f) =>
        `| #${f.issue.number} | #${f.origin!.pr} | ${f.origin!.how} | ${clean(f.issue.title.replace(/^\[[^\]]+\]\s*/, ""))} | \`${f.issue.author}\` | ${f.issue.state === "CLOSED" ? "cerrada" : "abierta"} |`,
    ),
    "",
    "### Mencionan una PR (origen sin confirmar)",
    "",
    "La issue cita una PR anterior, pero no dice que saliera de ella: puede ser el origen o solo contexto (un precedente, la PR que añadió lo que ahora se mejora).",
    "",
    mentioned.length ? "| Issue | Menciona la PR | Qué era | Abierta por | Estado |" : "Ninguna.",
    mentioned.length ? "|---|---|---|---|---|" : null,
    ...mentioned.map(
      (f) =>
        `| #${f.issue.number} | #${f.origin!.pr} | ${clean(f.issue.title.replace(/^\[[^\]]+\]\s*/, ""))} | \`${f.issue.author}\` | ${f.issue.state === "CLOSED" ? "cerrada" : "abierta"} |`,
    ),
    "",
    without.length
      ? `Sin ninguna PR en el texto: ${without.map((f) => `#${f.issue.number}`).join(", ")} (sin datos en el repositorio para enlazarlas).`
      : "Todas mencionan alguna PR.",
    "",
    "## Cuando los humanos dirigieron",
    "",
    "Lo que GitHub registra: los labels `needs-human` (un agente se bloquea y pide a una persona) y `manual` (trabajo que se saca del ciclo de agentes a propósito). Las decisiones tomadas en el chat o en persona: sin datos en el repositorio.",
    "",
    stories.length === 0 ? "Ningún `needs-human` ni `manual` registrado." : null,
    ...(stories.length
      ? [
          "| Label | Issue o PR | Puesto por | Quitado por | Cómo se resolvió (último comentario) | Estado |",
          "|---|---|---|---|---|---|",
          ...stories.map(
            (s) =>
              `| \`${s.label}\` | #${s.number} ${clean(titleOf(s.number).replace(/^\[[^\]]+\]\s*/, ""))} | \`${s.added.actor}\`, ${hhmm(s.added.createdAt)} | ${s.removed ? `\`${s.removed.actor}\`, ${hhmm(s.removed.createdAt)}` : "sigue puesto"} | ${resolutionText(s)} | ${{ CLOSED: "cerrada", MERGED: "fusionada", OPEN: "abierta" }[stateOf(s.number)] ?? stateOf(s.number)} |`,
          ),
        ]
      : []),
    "",
  ].filter((l): l is string => l !== null);
}
