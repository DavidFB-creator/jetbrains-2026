import { describe, expect, it } from "vitest";
import { firstBlocking, mergeStats, renderProceso, summarizePr, type GhIssue, type GhPr } from "./proceso-report";

const changes = `<!-- agent-review round=1 sha=abc verdict=changes -->
## 🤖 Review · ronda 1 · Cambios necesarios

### 🔴 Bloqueante
- **R1-1** \`lib/ai/tutor-filtro.ts:30\`: deja pasar «Imprime 0, 1 y 2».
- **R1-2** otra cosa

### 🟡 Mejora
- **R1-3** algo menor`;
const approved = "<!-- agent-review round=2 sha=def verdict=approved -->\n## 🤖 Review · ronda 2 · Aprobada";
const fix = "<!-- agent-fix round=1 -->\n## 🔧 Cambios ronda 1";

const prs: GhPr[] = [
  {
    number: 32,
    title: "feat(alumno): add tutor chat",
    state: "MERGED",
    roles: ["role:alumno"],
    comments: [
      { author: "rev", body: changes },
      { author: "dev", body: fix },
      { author: "human", body: "¿Y si el alumno escribe en catalán?" },
      { author: "rev", body: approved },
    ],
  },
  { number: 25, title: "feat(content): add exercises", state: "MERGED", roles: ["role:contenido"], comments: [{ author: "rev", body: approved }] },
  { number: 60, title: "feat(core): wip", state: "OPEN", roles: ["role:core"], comments: [] },
];
const issues: GhIssue[] = [
  { number: 3, title: "[T03] Ejercicios", state: "CLOSED", author: "a", roles: ["role:contenido"] },
  { number: 33, title: "[FIX] Grupos", state: "CLOSED", author: "rev", roles: ["role:profesor"] },
];

describe("firstBlocking", () => {
  it("devuelve el primer punto 🔴 sin negritas", () => {
    expect(firstBlocking(changes)).toBe("R1-1 `lib/ai/tutor-filtro.ts:30`: deja pasar «Imprime 0, 1 y 2».");
  });
  it("null si no hay sección 🔴", () => {
    expect(firstBlocking(approved)).toBeNull();
  });
});

describe("summarizePr", () => {
  it("cuenta rondas, cambios y comentarios humanos (sin reviews ni respuestas de agentes)", () => {
    expect(summarizePr(prs[0])).toMatchObject({ rounds: 2, approved: true, changesRounds: 1, humanComments: 1 });
  });
});

describe("renderProceso", () => {
  const md = renderProceso(prs, issues, { date: "2026-11-28", commits: 120 });
  it("resume las cifras", () => {
    expect(md).toContain("**3 PR** (2 fusionadas) y **120 commits**");
    expect(md).toContain("**2 issues**: 1 del backlog inicial y **1 abiertas durante el desarrollo**.");
    expect(md).toContain("**3 rondas de review** del agente revisor en 2 PR: 1 aprobadas a la primera y **1 con cambios pedidos**");
  });
  it("lista las PR con cambios con su punto bloqueante y las issues nuevas", () => {
    expect(md).toContain("- **#32** feat(alumno): add tutor chat · 2 rondas · aprobada");
    expect(md).toContain("  - 🔴 R1-1 `lib/ai/tutor-filtro.ts:30`: deja pasar «Imprime 0, 1 y 2».");
    expect(md).toContain("- **#33** [FIX] Grupos · role:profesor · cerrada · abierta por `rev`");
    expect(md).not.toContain("#3 [T03]");
  });
});

describe("mergeStats y el reparto de papeles", () => {
  const mark = { author: "alvaro", body: "<!-- agent-merge -->\nFusionada tras la review." };
  const merged = (number: number, comments = [] as GhPr["comments"]): GhPr => ({
    number,
    title: `pr ${number}`,
    state: "MERGED",
    roles: [],
    comments,
    mergedAt: "2026-11-28T15:00:00Z",
    mergedBy: "alvaro",
  });
  const list = [
    merged(17),
    merged(56),
    merged(70, [mark]),
    // A review that only mentions the marker inside its text is not a merge mark.
    merged(71, [{ author: "alvaro", body: "Al fusionar, deja `<!-- agent-merge -->`." }]),
  ];

  it("cuenta solo los comentarios que empiezan por el marcador agent-merge", () => {
    expect(mergeStats(list)).toEqual({ merged: 4, marked: 1, logins: ["alvaro"] });
  });

  it("el marcador de fusión no cuenta como comentario humano", () => {
    expect(summarizePr(list[2]).humanComments).toBe(0);
  });

  it("la introducción describe los tres papeles sin partir en antes y después de la #56", () => {
    const md = renderProceso(list, [], { date: "2026-11-28", commits: 1 });
    expect(md).toContain("- **Agentes de desarrollo**");
    expect(md).toContain("fusiona las PR que aprueba, con el permiso que le dieron los humanos en el chat al empezar a fusionar.");
    expect(md).toContain("- **Humanos**: dirigen y deciden lo importante");
    expect(md).not.toContain("antes de que el revisor pudiera fusionar");
    expect(md).toContain("**Fusiones**: 4 PR fusionadas. GitHub no distingue si fusionó el agente o el humano: el revisor usa la misma cuenta (`alvaro`).");
    expect(md).toContain("lleva **1**; las anteriores no se pueden atribuir.");
  });
});
