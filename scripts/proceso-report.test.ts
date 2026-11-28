import { describe, expect, it } from "vitest";
import { firstBlocking, mergeSplit, renderProceso, summarizePr, type GhIssue, type GhPr } from "./proceso-report";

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

describe("mergeSplit y el reparto de papeles", () => {
  const merged = (number: number, mergedAt: string, mergedBy = "alvaro"): GhPr => ({
    number,
    title: `pr ${number}`,
    state: "MERGED",
    roles: [],
    comments: [],
    mergedAt,
    mergedBy,
  });
  const list = [
    merged(17, "2026-11-28T13:00:00Z"),
    merged(56, "2026-11-28T15:00:00Z"),
    merged(57, "2026-11-28T15:30:00Z"),
    merged(58, "2026-11-28T16:00:00Z"),
  ];

  it("separa las fusiones de antes y de después de que el revisor pudiera fusionar", () => {
    expect(mergeSplit(list, 56)).toEqual({ from: "2026-11-28T15:00:00Z", before: 2, after: 2, logins: ["alvaro"] });
  });

  it("sin la PR de referencia no inventa nada", () => {
    expect(mergeSplit(list, 99)).toMatchObject({ from: null, after: 0 });
  });

  it("la introducción describe a agentes, revisor y humanos, y dice que GitHub no distingue quién fusionó", () => {
    const md = renderProceso(list, [], { date: "2026-11-28", commits: 1, reviewerMergesFrom: 56 });
    expect(md).toContain("- **Agentes de desarrollo**");
    expect(md).toContain("desde la #56, fusiona las PR que aprueba, con permiso de los humanos.");
    expect(md).toContain("- **Humanos**: dirigen y deciden lo importante");
    expect(md).not.toContain("Los humanos dirigen, comentan y fusionan");
    expect(md).toContain("**Fusiones**: 2 antes de que el revisor pudiera fusionar (#56) y **2 desde entonces**.");
    expect(md).toContain("el revisor usa la misma cuenta (`alvaro`)");
  });
});
