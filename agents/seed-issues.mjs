#!/usr/bin/env node
// Creates the backlog issues on GitHub, in order, with their dependencies.
// Safe to run twice: issues whose "[Txx]" title already exists are skipped.
//
//   node agents/seed-issues.mjs            # create
//   node agents/seed-issues.mjs --dry-run  # only show what it would create

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const dryRun = process.argv.includes("--dry-run");
const { tasks } = JSON.parse(readFileSync(new URL("./backlog.json", import.meta.url), "utf8"));
const gh = (args) => execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

const numberOf = new Map();
if (!dryRun) {
  const existing = JSON.parse(gh(["issue", "list", "--state", "all", "--limit", "300", "--json", "number,title"]));
  for (const issue of existing) {
    const m = /^\[(T\d+)\]/.exec(issue.title);
    if (m) numberOf.set(m[1], issue.number);
  }
}

let fakeNumber = 1;
for (const t of tasks) {
  const title = `[${t.key}] ${t.title}`;
  if (numberOf.has(t.key)) {
    console.log(`= #${numberOf.get(t.key)} ${title} (ya existía)`);
    continue;
  }
  const deps = t.deps.map((key) => {
    if (!numberOf.has(key)) throw new Error(`${t.key} depende de ${key}, que no existe o va después en backlog.json`);
    return `#${numberOf.get(key)}`;
  });
  const body = [
    `**Rol:** \`${t.role}\``,
    `**Depende de:** ${deps.length ? deps.join(" ") : "nada"}`,
    `**Fase:** ${t.phase}`,
    `**PR sugerida:** \`${t.pr}\``,
    "",
    "### Qué",
    t.what,
    "",
    "### Hecho cuando",
    ...t.done.map((d) => `- [ ] ${d}`),
    "- [ ] `npm run lint && npm run typecheck && npm test && npm run build` pasan",
  ].join("\n");

  if (dryRun) {
    const n = fakeNumber++;
    numberOf.set(t.key, n);
    console.log(`+ #${n} ${title}  [role:${t.role}]  depende de: ${deps.join(" ") || "nada"}`);
    continue;
  }
  const url = gh(["issue", "create", "--title", title, "--body", body, "--label", `role:${t.role}`]);
  const n = Number(url.split("/").pop());
  numberOf.set(t.key, n);
  console.log(`+ #${n} ${title}`);
}
console.log(dryRun ? "\n(dry run: no se ha creado nada)" : "\nListo.");
