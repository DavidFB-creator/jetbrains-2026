/**
 * Generates docs/proceso-agentes.md with real data of the repository (PR, issues,
 * review rounds), to update it right before presenting.
 *
 *   npm run docs:proceso
 *
 * Uses the `gh` session of whoever runs it; it only writes logins, never tokens or emails.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { runScript, UserError } from "./errores";
import { renderHistoria, type HistoriaIssue, type HistoriaPr, type LabelEvent, type QuotedOrigin } from "./proceso-historia";
import { renderProceso, type GhIssue, type GhPr } from "./proceso-report";

const OUT = path.join("docs", "proceso-agentes.md");

type Label = { name: string };
type RawPr = {
  number: number;
  title: string;
  state: GhPr["state"];
  labels: Label[];
  comments: { author: { login: string } | null; body: string; createdAt: string }[];
  mergedAt: string | null;
  mergedBy: { login: string } | null;
};
type RawIssue = {
  number: number;
  title: string;
  state: GhIssue["state"];
  labels: Label[];
  author: { login: string } | null;
  body: string;
  comments: { author: { login: string } | null; body: string; createdAt: string }[];
};
type RawEvent = {
  event: string;
  label?: { name: string };
  actor: { login: string } | null;
  created_at: string;
  issue: { number: number; pull_request?: unknown };
};
/** Issues that cite no PR: the PR that wrote the text they quote (`git log -S`). Edited by hand, checked by the script. */
type QuoteHint = { issue: number; file: string; quote: string; why: string };

function gh<T>(args: string[]): T {
  try {
    return JSON.parse(execFileSync("gh", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new UserError("No encuentro `gh`. Instálalo e inicia sesión con `gh auth login`.");
    throw new UserError(`Falló \`gh ${args.slice(0, 2).join(" ")}\`: comprueba la conexión y \`gh auth status\`.`);
  }
}

const roles = (labels: Label[]) => labels.map((l) => l.name).filter((n) => n.startsWith("role:"));

/** Commits of every PR. Only `totalCount`: asking `gh pr list` for the commits goes over GraphQL's node limit. */
function prCommitCounts(): Map<number, number> {
  const [owner, name] = execFileSync("gh", ["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"], { encoding: "utf8" })
    .trim()
    .split("/");
  const query = `query($owner: String!, $name: String!, $endCursor: String) {
    repository(owner: $owner, name: $name) {
      pullRequests(first: 100, after: $endCursor) {
        nodes { number commits { totalCount } }
        pageInfo { hasNextPage endCursor }
      }
    }
  }`;
  type Page = { data: { repository: { pullRequests: { nodes: { number: number; commits: { totalCount: number } }[] } } } };
  const pages = gh<Page[]>(["api", "graphql", "--paginate", "--slurp", "-f", `query=${query}`, "-F", `owner=${owner}`, "-F", `name=${name}`]);
  return new Map(pages.flatMap((p) => p.data.repository.pullRequests.nodes).map((n) => [n.number, n.commits.totalCount]));
}

/** Labels put on and taken off (needs-human, manual…), from the repository's issue events. */
function labelEvents(): LabelEvent[] {
  const repo = execFileSync("gh", ["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"], { encoding: "utf8" }).trim();
  const pages = gh<RawEvent[][]>(["api", `repos/${repo}/issues/events?per_page=100`, "--paginate", "--slurp"]);
  return pages
    .flat()
    .filter((e) => (e.event === "labeled" || e.event === "unlabeled") && e.label)
    .map((e) => ({
      number: e.issue.number,
      event: e.event as LabelEvent["event"],
      label: e.label!.name,
      actor: e.actor?.login ?? "",
      createdAt: e.created_at,
      isPr: Boolean(e.issue.pull_request),
    }));
}

/** For each hint, the oldest commit that added the quoted text, and the PR GitHub links to it. Skips what it can't find. */
function quotedOrigins(): QuotedOrigin[] {
  const hints = JSON.parse(readFileSync(path.join("scripts", "proceso-origenes.json"), "utf8")) as QuoteHint[];
  const repo = execFileSync("gh", ["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"], { encoding: "utf8" }).trim();
  const out: QuotedOrigin[] = [];
  for (const h of hints) {
    const shas = execFileSync("git", ["log", "--format=%H", "-S", h.quote, "origin/main", "--", h.file], { encoding: "utf8" }).trim().split("\n");
    const first = shas.filter(Boolean).at(-1);
    if (!first) continue;
    const pulls = gh<{ number: number }[]>(["api", `repos/${repo}/commits/${first}/pulls`]);
    if (pulls[0]) out.push({ issue: h.issue, pr: pulls[0].number, file: h.file, quote: h.quote });
  }
  return out;
}

function main() {
  const rawPrs = gh<RawPr[]>([
    "pr", "list", "--state", "all", "--limit", "500", "--json", "number,title,state,labels,comments,mergedAt,mergedBy",
  ]);
  const prs: GhPr[] = rawPrs.map((p) => ({
    number: p.number,
    title: p.title,
    state: p.state,
    roles: roles(p.labels),
    mergedAt: p.mergedAt,
    mergedBy: p.mergedBy?.login ?? null,
    comments: p.comments.map((c) => ({ author: c.author?.login ?? "", body: c.body })),
  }));
  const rawIssues = gh<RawIssue[]>([
    "issue", "list", "--state", "all", "--limit", "500", "--json", "number,title,state,labels,author,body,comments",
  ]);
  const issues: GhIssue[] = rawIssues.map((i) => ({
    number: i.number,
    title: i.title,
    state: i.state,
    author: i.author?.login ?? "",
    roles: roles(i.labels),
  }));

  try {
    execFileSync("git", ["fetch", "--quiet", "origin", "main"], { stdio: ["ignore", "ignore", "pipe"] });
  } catch {
    throw new UserError("Falló `git fetch origin main`: comprueba la conexión y vuelve a probar.");
  }
  const commits = Number(execFileSync("git", ["rev-list", "--count", "origin/main"], { encoding: "utf8" }).trim());

  const commitCounts = prCommitCounts();
  const historia = renderHistoria({
    prs: rawPrs.map<HistoriaPr>((p) => ({
      number: p.number,
      title: p.title,
      state: p.state,
      roles: roles(p.labels),
      commits: commitCounts.get(p.number) ?? 0,
      comments: p.comments.map((c) => ({ author: c.author?.login ?? "", body: c.body, createdAt: c.createdAt })),
    })),
    issues: rawIssues.map<HistoriaIssue>((i) => ({
      number: i.number,
      title: i.title,
      state: i.state,
      author: i.author?.login ?? "",
      roles: roles(i.labels),
      body: i.body,
      comments: i.comments.map((c) => ({ author: c.author?.login ?? "", body: c.body, createdAt: c.createdAt })),
    })),
    events: labelEvents(),
    quoted: quotedOrigins(),
  });

  const report = renderProceso(prs, issues, { date: new Date().toISOString().slice(0, 10), commits }, historia);
  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, report);
  console.log(`✔ ${OUT}: ${prs.length} PR y ${issues.length} issues`);
}

runScript(main);
