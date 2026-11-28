/**
 * Generates docs/proceso-agentes.md with real data of the repository (PR, issues,
 * review rounds), to update it right before presenting.
 *
 *   npm run docs:proceso
 *
 * Uses the `gh` session of whoever runs it; it only writes logins, never tokens or emails.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { renderProceso, type GhIssue, type GhPr } from "./proceso-report";

const OUT = path.join("docs", "proceso-agentes.md");
/** #56: since this PR, the reviewer merges the PR it approves (with the humans' permission). */
const REVIEWER_MERGES_FROM = 56;

type Label = { name: string };
type RawPr = {
  number: number;
  title: string;
  state: GhPr["state"];
  labels: Label[];
  comments: { author: { login: string } | null; body: string }[];
  mergedAt: string | null;
  mergedBy: { login: string } | null;
};
type RawIssue = { number: number; title: string; state: GhIssue["state"]; labels: Label[]; author: { login: string } | null };

function gh<T>(args: string[]): T {
  try {
    return JSON.parse(execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new Error("No encuentro `gh`. Instálalo e inicia sesión con `gh auth login`.");
    throw new Error(`Falló \`gh ${args.slice(0, 2).join(" ")}\`: comprueba la conexión y \`gh auth status\`.`);
  }
}

const roles = (labels: Label[]) => labels.map((l) => l.name).filter((n) => n.startsWith("role:"));

function main() {
  const prs: GhPr[] = gh<RawPr[]>([
    "pr", "list", "--state", "all", "--limit", "500", "--json", "number,title,state,labels,comments,mergedAt,mergedBy",
  ]).map((p) => ({
    number: p.number,
    title: p.title,
    state: p.state,
    roles: roles(p.labels),
    mergedAt: p.mergedAt,
    mergedBy: p.mergedBy?.login ?? null,
    comments: p.comments.map((c) => ({ author: c.author?.login ?? "", body: c.body })),
  }));
  const issues: GhIssue[] = gh<RawIssue[]>([
    "issue", "list", "--state", "all", "--limit", "500", "--json", "number,title,state,labels,author",
  ]).map((i) => ({
    number: i.number,
    title: i.title,
    state: i.state,
    author: i.author?.login ?? "",
    roles: roles(i.labels),
  }));

  execFileSync("git", ["fetch", "--quiet", "origin", "main"]);
  const commits = Number(execFileSync("git", ["rev-list", "--count", "origin/main"], { encoding: "utf8" }).trim());

  const report = renderProceso(prs, issues, {
    date: new Date().toISOString().slice(0, 10),
    commits,
    reviewerMergesFrom: REVIEWER_MERGES_FROM,
  });
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, report);
  console.log(`✔ ${OUT}: ${prs.length} PR y ${issues.length} issues`);
}

try {
  main();
} catch (error) {
  console.error(`✘ ${(error as Error).message}`);
  process.exit(1);
}
