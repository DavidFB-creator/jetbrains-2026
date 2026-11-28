import { describe, expect, it } from "vitest";
import {
  agentStats,
  findOrigin,
  findings,
  labelStories,
  renderHistoria,
  resolutionOf,
  responseMinutes,
  type HistoriaIssue,
  type HistoriaPr,
  type LabelEvent,
} from "./proceso-historia";

const c = (createdAt: string, body: string) => ({ author: "x", body, createdAt });
const changes = (round: number) => `<!-- agent-review round=${round} sha=a verdict=changes -->\n## Review`;
const approved = (round: number) => `<!-- agent-review round=${round} sha=b verdict=approved -->`;
const fix = (round: number) => `<!-- agent-fix round=${round} -->\n## 🔧 Cambios`;

const issue = (number: number, title: string, body: string, extra: Partial<HistoriaIssue> = {}): HistoriaIssue => ({
  number,
  title,
  state: "CLOSED",
  author: "rev",
  roles: ["role:profesor"],
  body,
  ...extra,
});

describe("responseMinutes", () => {
  it("mide de cada «cambios pedidos» al siguiente agent-fix, aunque los comentarios lleguen desordenados", () => {
    const comments = [
      c("2026-11-28T16:01:43Z", fix(1)),
      c("2026-11-28T16:00:13Z", changes(1)),
      c("2026-11-28T16:10:00Z", changes(2)),
      c("2026-11-28T16:14:00Z", fix(2)),
      c("2026-11-28T16:20:00Z", approved(3)),
    ];
    expect(responseMinutes(comments)).toEqual([1.5, 4]);
  });

  it("sin respuesta del agente no cuenta", () => {
    expect(responseMinutes([c("2026-11-28T16:00:00Z", changes(1))])).toEqual([]);
  });
});

describe("findOrigin", () => {
  const prs = new Set([30, 57, 113, 120, 125]);

  it("prefiere lo explícito: «R1-1 de la review de #N» y «lo encontró … en la #N»", () => {
    expect(findOrigin(issue(127, "[UX] x", "R1-1 de la review de #125: …"), prs, [])).toEqual({ pr: 125, how: "explícito" });
    expect(findOrigin(issue(122, "[FIX] x", "Lo encontró `contenido` en la #120: el aviso (#111)…"), prs, [])).toEqual({ pr: 120, how: "explícito" });
  });

  it("si no, la primera PR anterior que cita (no issues ni PR posteriores)", () => {
    expect(findOrigin(issue(33, "[FIX] x", "Ver #3 y, en `GET /api/clase/grupos` (#30), … luego #200"), prs, [])).toEqual({ pr: 30, how: "citada" });
  });

  it("si no cita ninguna, la PR que escribió el texto que cita; y si no hay nada, null", () => {
    const quoted = [{ issue: 62, pr: 57, file: "docs/demo.md", quote: "sin Pyodide" }];
    expect(findOrigin(issue(62, "[FIX] x", "El plan B de docs/demo.md…"), prs, quoted)).toEqual({ pr: 57, how: "por el texto citado" });
    expect(findOrigin(issue(23, "[FIX] x", "Error en el build"), prs, quoted)).toBeNull();
  });
});

describe("findings", () => {
  it("solo problemas ([FIX], [UX], [PEDAGOGÍA]) o issues con origen explícito, nunca el backlog ni [A11Y] planificadas", () => {
    const prs = new Set([30, 92, 113]);
    const list = findings(
      [
        issue(3, "[T03] Ejercicios", "como #30"),
        issue(33, "[FIX] Grupos", "(#30)"),
        issue(90, "[FEAT] Lo he explicado", "(#30)"),
        issue(119, "[FEAT] --clase", "Lo encontró `contenido` en la #113"),
        issue(85, "[A11Y] Accesibilidad", "nada"),
        issue(134, "[A11Y] Accesibilidad del profesor", "El alumno tuvo su pasada (#92)"),
      ],
      prs,
      [],
    );
    expect(list.map((f) => [f.issue.number, f.origin?.pr ?? null, f.origin?.how ?? null])).toEqual([
      [33, 30, "citada"],
      [119, 113, "explícito"],
    ]);
  });

  it("«salió de la #N» y «al probar la #N» también son explícitos", () => {
    const prs = new Set([44, 57]);
    expect(findOrigin(issue(52, "[FIX] x", "Salió de la #44 al ensayar"), prs, [])).toEqual({ pr: 44, how: "explícito" });
    expect(findOrigin(issue(62, "[FIX] x", "Al probar la #57 sin red…"), prs, [])).toEqual({ pr: 57, how: "explícito" });
  });

  it("el informe separa los orígenes confirmados de las simples menciones", () => {
    const prs: HistoriaPr[] = [30, 113].map((number) => ({ number, title: "x", state: "MERGED", roles: [], commits: 1, comments: [] }));
    const md = renderHistoria({
      prs,
      issues: [issue(33, "[FIX] Grupos", "(#30)"), issue(122, "[FIX] Aviso", "Lo encontró `contenido` en la #113")],
      events: [],
      quoted: [],
    }).join("\n");
    const confirmed = md.slice(md.indexOf("### Con origen confirmado"), md.indexOf("### Mencionan una PR"));
    const mentioned = md.slice(md.indexOf("### Mencionan una PR"), md.indexOf("## Cuando los humanos"));
    expect(confirmed).toContain("| #122 | #113 | explícito |");
    expect(confirmed).not.toContain("#33");
    expect(mentioned).toContain("| #33 | #30 | Grupos |");
  });
});

describe("labelStories y resolutionOf", () => {
  const events: LabelEvent[] = [
    { number: 115, event: "unlabeled", label: "needs-human", actor: "rev", createdAt: "2026-11-28T17:36:57Z", isPr: false },
    { number: 115, event: "labeled", label: "needs-human", actor: "core", createdAt: "2026-11-28T17:31:41Z", isPr: false },
    { number: 94, event: "labeled", label: "manual", actor: "rev", createdAt: "2026-11-28T16:37:28Z", isPr: false },
    { number: 5, event: "labeled", label: "status:approved", actor: "rev", createdAt: "2026-11-28T15:00:00Z", isPr: true },
  ];

  it("empareja cada label con quién lo quitó, en orden, e ignora los demás labels", () => {
    const stories = labelStories(events);
    expect(stories.map((s) => [s.number, s.label, s.added.actor, s.removed?.actor ?? null])).toEqual([
      [94, "manual", "rev", null],
      [115, "needs-human", "core", "rev"],
    ]);
  });

  it("la resolución es el título del último comentario hasta ese momento", () => {
    const comments = [
      c("2026-11-28T17:31:39Z", "<!-- agent-blocked issue=115 -->\n## 🔎 No lo reproduzco"),
      c("2026-11-28T17:36:55Z", "<!-- agent-reply -->\n## Decisión del revisor: cerrar como «no se reproduce»\n\nLo he probado…"),
      c("2026-11-28T18:00:00Z", "Un comentario posterior"),
    ];
    expect(resolutionOf(comments, "2026-11-28T17:37:57Z")).toBe("Decisión del revisor: cerrar como «no se reproduce»");
    expect(resolutionOf(comments, "2026-11-28T17:00:00Z")).toBeNull();
  });
});

describe("agentStats y renderHistoria", () => {
  const prs: HistoriaPr[] = [
    {
      number: 66,
      title: "docs",
      state: "MERGED",
      roles: ["role:contenido"],
      commits: 5,
      comments: [c("2026-11-28T16:00:00Z", changes(1)), c("2026-11-28T16:02:00Z", fix(1)), c("2026-11-28T16:04:00Z", approved(2))],
    },
    { number: 72, title: "docs", state: "MERGED", roles: ["role:contenido"], commits: 1, comments: [c("2026-11-28T16:10:00Z", approved(1))] },
  ];
  const issues = [
    issue(3, "[T03] Ejercicios", "", { roles: ["role:contenido"] }),
    issue(53, "[DOCS] Guion", "", { roles: ["role:contenido"] }),
    issue(70, "[DOCS] Presentación", "", { roles: ["role:contenido"] }),
  ];

  it("cuenta PR, rondas, cambios pedidos, respuesta, commits y tipos de issue por rol", () => {
    const contenido = agentStats(prs, issues).find((s) => s.role === "contenido")!;
    expect(contenido).toMatchObject({ prs: 2, merged: 2, rounds: 3, withChanges: 1, meanResponseMin: 2, responses: 1, commitsPerPr: 3 });
    expect(contenido.tags).toEqual([
      ["DOCS", 2],
      ["backlog", 1],
    ]);
  });

  it("genera las tres secciones", () => {
    const md = renderHistoria({ prs, issues, events: [], quoted: [] }).join("\n");
    expect(md).toContain("## Comparativa por agente");
    expect(md).toContain("| `contenido` | 2 (2) | 3 | 1 | 2 min (1) | 3,0 | DOCS 2, backlog 1 |");
    expect(md).toContain("## Problemas encontrados al revisar o probar");
    expect(md).toContain("## Cuando los humanos dirigieron");
    expect(md).toContain("Ningún `needs-human` ni `manual` registrado.");
  });
});
