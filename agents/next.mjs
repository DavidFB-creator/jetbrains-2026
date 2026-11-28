#!/usr/bin/env node
// Tells an agent what to do next, based on GitHub issues, PRs and labels.
//
//   node agents/next.mjs --role <core|alumno|profesor|contenido|reviewer>
//   node agents/next.mjs --role <role> --wait [--max-minutes 8] [--interval 60]
//
// --wait keeps polling GitHub until there is work or the time runs out.
// Dev priority: fix > label > sync > continue > start > wait > done.
// No dependencies: only node, git and gh.

import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const DEV_ROLES = ["core", "alumno", "profesor", "contenido"];
const MAIN = "main";
const LABEL = {
  inProgress: "status:in-progress",
  needsReview: "status:needs-review",
  changes: "status:changes-requested",
  approved: "status:approved",
  manual: "manual",
};
// A person does the «manual» issues and PRs by hand: dev agents ignore them and the
// reviewer acts only when that person pings this handle (a question or a review request).
const MANUAL_PING = "@alvaroelpob";
const REPLY_MARK = "<!-- agent-reply";
const STATUS_LABELS = [LABEL.needsReview, LABEL.changes, LABEL.approved];
const REVIEW_MARK = "<!-- agent-review";
const FIX_MARK = "<!-- agent-fix";
const CHECKS = "npm run lint && npm run typecheck && npm test && npm run build";
const MAX_STACK = 2; // at most 2 open PRs underneath a new one

const USAGE = `Uso:
  node agents/next.mjs --role <core|alumno|profesor|contenido|reviewer>
  node agents/next.mjs --role <rol> --wait [--max-minutes 8] [--interval 60]`;

// ---------- helpers ----------

function run(cmd, args, { allowFail = false } = {}) {
  try {
    return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (err) {
    if (allowFail) return null;
    const detail = String(err.stderr || err.message || "").trim();
    throw new Error(`Falló \`${cmd} ${args.join(" ")}\`: ${detail}`);
  }
}
const ghJson = (args, opts) => {
  const out = run("gh", args, opts);
  return out ? JSON.parse(out) : null;
};
const gitOk = (args) => run("git", args, { allowFail: true }) !== null;
const hasLabel = (item, name) => (item.labels || []).some((l) => l.name === name);
const byNumber = (a, b) => a.number - b.number;
const time = (iso) => Date.parse(iso) || 0;

function issueOfBranch(branch) {
  const m = /^[a-z]+\/(\d+)-/.exec(branch || "");
  return m ? Number(m[1]) : null;
}

function depsOf(body) {
  const line = (body || "").split("\n").find((l) => /depende de/i.test(l));
  return line ? [...line.matchAll(/#(\d+)/g)].map((m) => Number(m[1])) : [];
}

function slugOf(title) {
  const words = title
    .replace(/^\[[^\]]*\]\s*/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  // keep whole words, up to ~40 chars
  let slug = "";
  for (const w of words) {
    const next = slug ? `${slug}-${w}` : w;
    if (next.length > 40 && slug) break;
    slug = next;
  }
  return slug;
}

const branchFor = (issue) => `feat/${issue.number}-${slugOf(issue.title)}`;

function result(action, lines) {
  return { action, text: [`ACTION: ${action}`, ...lines].join("\n") };
}

// ---------- GitHub state ----------

function snapshot() {
  run("git", ["fetch", "--prune", "--quiet", "origin"], { allowFail: true });
  const issues = ghJson(["issue", "list", "--state", "all", "--limit", "300", "--json", "number,title,state,labels,body"]) || [];
  const openPRs =
    ghJson([
      "pr", "list", "--state", "open", "--limit", "100",
      "--json", "number,title,headRefName,baseRefName,labels,headRefOid,isDraft,mergeable,url",
    ]) || [];
  const mergedPRs = ghJson(["pr", "list", "--state", "merged", "--limit", "200", "--json", "number,headRefName,baseRefName"]) || [];
  return { issues, openPRs, mergedPRs };
}

function conversation(prNumber) {
  const view = ghJson(["pr", "view", String(prNumber), "--json", "comments"]) || {};
  const comments = view.comments || [];
  const inline = ghJson(["api", `repos/{owner}/{repo}/pulls/${prNumber}/comments`], { allowFail: true }) || [];

  const reviews = comments.filter((c) => c.body.includes(REVIEW_MARK));
  const fixes = comments.filter((c) => c.body.includes(FIX_MARK));
  const lastReview = reviews.at(-1) || null;
  const lastFix = fixes.at(-1) || null;
  const since = lastFix ? time(lastFix.createdAt) : 0;

  const human = [
    ...comments
      .filter((c) => !c.body.includes(REVIEW_MARK) && !c.body.includes(FIX_MARK) && time(c.createdAt) > since)
      .map((c) => ({ who: c.author?.login || "?", when: c.createdAt, text: c.body.trim() })),
    ...inline
      .filter((c) => time(c.created_at) > since)
      .map((c) => ({
        who: c.user?.login || "?",
        when: c.created_at,
        text: `${c.path}:${c.line ?? c.original_line ?? "?"}: ${c.body.trim()}`,
      })),
  ].sort((a, b) => time(a.when) - time(b.when));

  const roundMatch = lastReview && /round=(\d+)/.exec(lastReview.body);
  const round = roundMatch ? Number(roundMatch[1]) : reviews.length;
  return { lastReview, lastFix, human, round, reviewCount: reviews.length };
}

// ---------- developers ----------

function decideDev(role, s) {
  const roleLabel = `role:${role}`;
  const prForIssue = (n) => s.openPRs.find((p) => issueOfBranch(p.headRefName) === n);
  // Merged into main, or into the branch of a stacked PR (its «Closes» does not fire there):
  // either way the work is done and must not be started again.
  const mergedToMain = (n) => s.mergedPRs.some((p) => issueOfBranch(p.headRefName) === n);
  const isDone = (n) => {
    const issue = s.issues.find((i) => i.number === n);
    return (issue && issue.state === "CLOSED") || mergedToMain(n);
  };

  const mine = s.openPRs.filter((p) => hasLabel(p, roleLabel) && !hasLabel(p, LABEL.manual)).sort(byNumber);

  // 1. fix: changes requested on one of my PRs, or a human commented since my last reply
  const toFix = mine.find((p) => hasLabel(p, LABEL.changes));
  if (toFix) return fixAction(toFix, conversation(toFix.number));
  for (const p of mine) {
    const conv = conversation(p.number);
    if (conv.human.length) return fixAction(p, conv);
  }

  // 2. label: a PR of mine without a status label is invisible to the reviewer
  const unlabeled = mine.find((p) => !p.isDraft && !STATUS_LABELS.some((l) => hasLabel(p, l)));
  if (unlabeled) {
    return result("label", [
      `PR: #${unlabeled.number} ${unlabeled.title}`,
      "",
      "PASOS:",
      `  1. gh pr edit ${unlabeled.number} --add-label ${LABEL.needsReview}`,
      "  2. Vuelve a ejecutar next.mjs.",
    ]);
  }

  // 3. sync: the base of one of my PRs moved, was merged or conflicts
  for (const p of mine) {
    const why = syncReason(p);
    if (why) return syncAction(p, why);
  }

  // 4/5. issues of my role with no PR yet
  const chainOf = (pr) => {
    const heads = [pr.headRefName];
    let cur = pr;
    for (let guard = 0; cur.baseRefName !== MAIN && guard < 10; guard++) {
      const parent = s.openPRs.find((x) => x.headRefName === cur.baseRefName);
      if (!parent) break;
      heads.push(parent.headRefName);
      cur = parent;
    }
    return heads;
  };

  const resolveBase = (issue) => {
    const pending = depsOf(issue.body).filter((d) => !isDone(d));
    if (pending.length === 0) return { ok: true, branch: MAIN };
    const prs = [];
    for (const d of pending) {
      const pr = prForIssue(d);
      if (!pr) return { ok: false, reason: `depende de #${d}, que todavía no tiene PR` };
      prs.push(pr);
    }
    const top = prs.find((p) => {
      const chain = chainOf(p);
      return prs.every((q) => chain.includes(q.headRefName));
    });
    if (!top) {
      return {
        ok: false,
        reason: `depende de varias PR abiertas que no están apiladas (${prs.map((p) => `#${p.number}`).join(", ")}); hay que esperar a que se fusione alguna`,
      };
    }
    const depth = chainOf(top).length;
    if (depth > MAX_STACK) {
      return { ok: false, reason: `habría ${depth + 1} PR apiladas; espera a que se fusione la de abajo` };
    }
    return { ok: true, branch: top.headRefName, viaPR: top };
  };

  const myIssues = s.issues
    .filter((i) => i.state === "OPEN" && hasLabel(i, roleLabel) && !hasLabel(i, LABEL.manual) && !prForIssue(i.number) && !mergedToMain(i.number))
    .sort(byNumber);

  const inProgress = myIssues.find((i) => hasLabel(i, LABEL.inProgress));
  if (inProgress) return issueAction("continue", role, inProgress, resolveBase(inProgress));

  const blocked = [];
  for (const issue of myIssues) {
    const base = resolveBase(issue);
    if (base.ok) return issueAction("start", role, issue, base);
    blocked.push(`#${issue.number} ${issue.title}: ${base.reason}`);
  }

  if (mine.length === 0 && myIssues.length === 0) {
    return result("done", [`No quedan issues ni PR abiertas del rol ${role}. Avisa al humano.`]);
  }

  const reasons = [
    ...mine.map((p) =>
      hasLabel(p, LABEL.approved)
        ? `PR #${p.number} aprobada, esperando a que un humano la fusione`
        : `PR #${p.number} esperando review`,
    ),
    ...blocked,
  ];
  return result("wait", [
    "MOTIVO:",
    ...reasons.map((r) => `  - ${r}`),
    "",
    `SIGUIENTE (no pares): en PRIMER PLANO con timeout 600000 ms → node agents/next.mjs --role ${role} --wait --max-minutes 9`,
  ]);
}

function syncReason(pr) {
  const head = `origin/${pr.headRefName}`;
  if (!gitOk(["rev-parse", "--verify", "--quiet", head])) return null; // not fetched yet
  if (pr.baseRefName !== MAIN) {
    const base = `origin/${pr.baseRefName}`;
    if (!gitOk(["rev-parse", "--verify", "--quiet", base])) return `su base (${pr.baseRefName}) ya no existe: se fusionó`;
    if (!gitOk(["merge-base", "--is-ancestor", base, head])) return `la PR de debajo (${pr.baseRefName}) tiene commits nuevos`;
  }
  if (pr.mergeable === "CONFLICTING") return `tiene conflictos con ${pr.baseRefName}`;
  return null;
}

function syncAction(pr, why) {
  const baseGone = why.includes("ya no existe");
  const target = baseGone ? MAIN : pr.baseRefName;
  return result("sync", [
    `PR: #${pr.number} ${pr.title} (${pr.headRefName} → ${pr.baseRefName})`,
    `MOTIVO: ${why}`,
    "",
    "PASOS:",
    `  1. git fetch origin && git switch ${pr.headRefName} && git pull --rebase`,
    `  2. git rebase origin/${target}`,
    "     Conflictos en tus carpetas: resuélvelos. En package-lock.json: npm install && git add package-lock.json.",
    "     Conflictos en carpetas de otro rol: git rebase --abort y avisa al humano.",
    `  3. ${CHECKS}`,
    "  4. git push --force-with-lease",
    ...(baseGone ? [`  5. gh pr edit ${pr.number} --base ${MAIN}`] : []),
    `  ${baseGone ? 6 : 5}. Vuelve a ejecutar next.mjs.`,
  ]);
}

function fixAction(pr, conv) {
  // A review is pending only if it came after my last agent-fix reply.
  const pendingReview =
    conv.lastReview && (!conv.lastFix || time(conv.lastReview.createdAt) > time(conv.lastFix.createdAt))
      ? conv.lastReview
      : null;
  const round = conv.round || 1;
  const labelStep = hasLabel(pr, LABEL.needsReview)
    ? "(ya tiene status:needs-review: no toques los labels)"
    : `gh pr edit ${pr.number} ${hasLabel(pr, LABEL.changes) ? `--remove-label ${LABEL.changes} ` : ""}${
        hasLabel(pr, LABEL.approved) ? `--remove-label ${LABEL.approved} ` : ""
      }--add-label ${LABEL.needsReview}`;
  const why = [
    conv.human.length ? `${conv.human.length} comentario(s) humano(s) nuevo(s)` : null,
    pendingReview ? "review con cambios" : null,
  ].filter(Boolean);
  const lines = [
    `PR: #${pr.number} ${pr.title} (${pr.headRefName} → ${pr.baseRefName})`,
    `RONDA: ${round}`,
    `MOTIVO: ${why.join(" + ") || "un humano ha pedido cambios con el label"}`,
    "",
    "PASOS:",
    `  1. git fetch origin && git switch ${pr.headRefName} && git pull --rebase`,
    "  2. Aplica los puntos en orden: comentarios humanos → 🔴 → 🟡 → 🟢 (solo si son rápidos).",
    `     Un commit por punto, con el id al final: fix(<scope>): <qué> (R${round}-1), o (H1), (H2)… para los humanos.`,
    "     Si un comentario humano no pide cambios (una pregunta, un «bien hecho»), contéstalo en la respuesta y ya.",
    `  3. ${CHECKS}`,
    "  4. git push",
    `  5. Escribe .agent-tmp/fix-${pr.number}.md con el formato agent-fix round=${round} de agents/FLUJO.md`,
    `     y publícalo: gh pr comment ${pr.number} --body-file .agent-tmp/fix-${pr.number}.md`,
    `  6. ${labelStep}`,
    "  7. Vuelve a ejecutar next.mjs.",
  ];
  if (conv.human.length) {
    lines.push("", "----- COMENTARIOS HUMANOS (van primero) -----");
    for (const c of conv.human) lines.push(`[${c.who}, ${c.when}]`, c.text, "");
  }
  if (pendingReview) lines.push("", `----- REVIEW (ronda ${round}) -----`, pendingReview.body.trim());
  return result("fix", lines);
}

function issueAction(action, role, issue, base) {
  const n = issue.number;
  const branch = branchFor(issue);
  const lines = [`ISSUE: #${n} ${issue.title}`];

  if (!base.ok) {
    // continue on an issue whose dependency is gone/blocked: still let them resume
    lines.push(`AVISO: ${base.reason}. Sigue con lo que no dependa de eso.`);
    base = { ok: true, branch: MAIN };
  }
  lines.push(
    `BASE: ${base.branch}${base.viaPR ? ` (la PR #${base.viaPR.number} aún está abierta: trabajas encima de ella)` : ""}`,
    `RAMA: ${branch}`,
    "",
    "PASOS:",
  );

  const steps = [];
  if (action === "start") {
    steps.push(`git fetch origin && git switch -c ${branch} origin/${base.branch}`);
    steps.push(`gh issue edit ${n} --add-label ${LABEL.inProgress}`);
  } else {
    const local = gitOk(["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`]);
    const remote = gitOk(["rev-parse", "--verify", "--quiet", `refs/remotes/origin/${branch}`]);
    steps.push(
      local || remote
        ? `git fetch origin && git switch ${branch}`
        : `No encuentro la rama ${branch}. Si usaste otro nombre, cámbiate a ella; si no existe, créala: git switch -c ${branch} origin/${base.branch}`,
    );
  }
  steps.push('Implementa solo lo de "Hecho cuando" (abajo), dentro de tus carpetas (agents/FLUJO.md).');
  steps.push(CHECKS);
  steps.push(`Commits en Conventional Commits y git push -u origin ${branch}`);
  if (base.branch !== MAIN) {
    steps.push(
      `Antes de abrir la PR: git ls-remote --exit-code --heads origin ${base.branch}\n` +
        `     Si ya no existe (se fusionó): git fetch origin && git rebase origin/${MAIN} && git push --force-with-lease, y usa --base ${MAIN}.`,
    );
  }
  steps.push(
    `Escribe .agent-tmp/pr-${n}.md con la plantilla .github/pull_request_template.md (incluye "Closes #${n}") y:\n` +
      `     gh pr create --base ${base.branch} --head ${branch} --title "<tipo>(<scope>): <qué hace>" --body-file .agent-tmp/pr-${n}.md --label ${LABEL.needsReview} --label role:${role}`,
  );
  steps.push(`gh issue edit ${n} --remove-label ${LABEL.inProgress}`);
  steps.push("Vuelve a ejecutar next.mjs.");

  steps.forEach((step, i) => lines.push(`  ${i + 1}. ${step}`));
  lines.push("", "----- ISSUE -----", (issue.body || "").trim());
  return result(action, lines);
}

// ---------- reviewer ----------

// Other open PRs that change the same files as `pr`. Stacked parent/child PRs are
// labelled, because touching the same file there is expected.
function overlapsOf(pr) {
  const withFiles =
    ghJson(["pr", "list", "--state", "open", "--limit", "100", "--json", "number,files,headRefName,baseRefName,labels"], {
      allowFail: true,
    }) || [];
  const pathsOf = (p) => (p.files || []).map((f) => f.path);
  const self = withFiles.find((p) => p.number === pr.number);
  const mine = new Set(self ? pathsOf(self) : []);
  const found = [];
  for (const other of withFiles) {
    if (other.number === pr.number) continue;
    const shared = pathsOf(other).filter((f) => mine.has(f));
    if (shared.length === 0) continue;
    const role = (other.labels || []).map((l) => l.name).find((n) => n.startsWith("role:")) || "sin rol";
    const relation =
      other.headRefName === pr.baseRefName ? " [es la PR de debajo: normal]"
      : other.baseRefName === pr.headRefName ? " [está apilada encima: normal]"
      : "";
    found.push(`#${other.number} (${role})${relation}: ${shared.join(", ")}`);
  }
  return found;
}

// The last ping to MANUAL_PING on a «manual» issue or PR that has no reply after it.
function pendingPing(number) {
  const comments = ghJson(["api", `repos/{owner}/{repo}/issues/${number}/comments`], { allowFail: true }) || [];
  const isReply = (c) => c.body.includes(REPLY_MARK) || c.body.includes(REVIEW_MARK);
  const lastReply = comments.filter(isReply).at(-1);
  const since = lastReply ? time(lastReply.created_at) : 0;
  return comments.filter((c) => !isReply(c) && c.body.includes(MANUAL_PING) && time(c.created_at) > since).at(-1) || null;
}

function decideReviewer(s) {
  const manual = [
    ...s.openPRs.filter((p) => hasLabel(p, LABEL.manual)).map((p) => ({ ...p, kind: "pr" })),
    ...s.issues.filter((i) => i.state === "OPEN" && hasLabel(i, LABEL.manual)).map((i) => ({ ...i, kind: "issue" })),
  ];
  for (const item of manual) {
    const ping = pendingPing(item.number);
    if (!ping) continue;
    const where = item.kind === "pr" ? "PR" : "issue";
    return result("ping", [
      `${where.toUpperCase()}: #${item.number} ${item.title}  (manual: la hace un humano a mano)`,
      `DE: ${ping.user?.login || "?"} · ${ping.created_at}`,
      "MENSAJE:",
      ...ping.body.trim().split("\n").map((l) => `  ${l}`),
      "",
      "PASOS:",
      "  - Si pide una review (y es una PR): haz la review normal (pasos de «review», marcador agent-review),",
      "    pero NO fusiones sin que lo pida y NO toques su código: los cambios los hace él.",
      `  - Si pregunta algo: contesta en un comentario que empiece por ${REPLY_MARK} -->`,
      `    (gh ${item.kind} comment ${item.number} --body-file .agent-tmp/reply-${item.number}.md). No escribas ${MANUAL_PING} en tu respuesta.`,
      "  - Luego vuelve a ejecutar next.mjs.",
    ]);
  }

  const queue = s.openPRs
    .filter((p) => hasLabel(p, LABEL.needsReview) && !p.isDraft && !hasLabel(p, LABEL.manual))
    .sort((a, b) => (a.baseRefName === MAIN ? 0 : 1) - (b.baseRefName === MAIN ? 0 : 1) || byNumber(a, b));

  if (queue.length === 0) {
    const changes = s.openPRs.filter((p) => hasLabel(p, LABEL.changes)).map((p) => `#${p.number}`);
    const approved = s.openPRs.filter((p) => hasLabel(p, LABEL.approved)).map((p) => `#${p.number}`);
    return result("wait", [
      "MOTIVO: no hay PR con status:needs-review.",
      `  - Con cambios pedidos: ${changes.join(", ") || "ninguna"}`,
      `  - Aprobadas, esperando merge humano: ${approved.join(", ") || "ninguna"}`,
      "",
      "SIGUIENTE (no pares): en PRIMER PLANO con timeout 600000 ms → node agents/next.mjs --role reviewer --wait --max-minutes 9",
    ]);
  }

  const pr = queue[0];
  const conv = conversation(pr.number);
  const round = conv.reviewCount + 1;
  const issue = issueOfBranch(pr.headRefName);
  const lines = [
    `PR: #${pr.number} ${pr.title}`,
    `RAMA: ${pr.headRefName} → ${pr.baseRefName}`,
    `ISSUE: ${issue ? `#${issue}` : "(no se deduce de la rama: búscala en el cuerpo de la PR)"}`,
    `RONDA: ${round}`,
    `SHA: ${pr.headRefOid}`,
    `EN COLA DESPUÉS: ${queue.slice(1).map((p) => `#${p.number}`).join(", ") || "ninguna"}`,
    "",
    "PASOS:",
    `  1. gh pr checkout ${pr.number} && npm ci`,
    "  2. npm run lint; npm run typecheck; npm test; npm run build  (apunta cuáles fallan)",
    `  3. ${issue ? `gh issue view ${issue} && ` : ""}gh pr diff ${pr.number}`,
    "  4. Pruébalo: npm run dev en segundo plano + curl a las rutas; ejecuta los scripts nuevos.",
    "  5. Solapes: mira la sección SOLAPES de abajo (gh pr diff <otra>) y busca en main y en las otras PR",
    "     si ya existe lo mismo con otro nombre (tabla, ruta, tipo, helper, componente). Ver «Solapes» en agents/FLUJO.md.",
    `  6. Escribe .agent-tmp/review-${pr.number}.md empezando por:`,
    `     <!-- agent-review round=${round} sha=${pr.headRefOid} verdict=changes|approved -->`,
    `     y publícalo: gh pr comment ${pr.number} --body-file .agent-tmp/review-${pr.number}.md`,
    `  7. gh pr edit ${pr.number} --remove-label ${LABEL.needsReview} --add-label ${LABEL.approved}|${LABEL.changes}`,
    "  8. Para npm run dev y vuelve a ejecutar next.mjs.",
  ];
  if (round >= 4) lines.push("", "AVISO: es la ronda 4 o más. Si sigue habiendo 🔴, no comentes: avisa al humano.");
  const overlaps = overlapsOf(pr);
  lines.push("", "----- SOLAPES: OTRAS PR ABIERTAS QUE TOCAN LOS MISMOS ARCHIVOS -----");
  lines.push(
    ...(overlaps.length
      ? overlaps
      : ["(ninguna por archivos; revisa igualmente si algo está duplicado con otro nombre en main o en otra PR)"]),
  );
  if (conv.lastReview) lines.push("", `----- TU REVIEW ANTERIOR (ronda ${conv.round}) -----`, conv.lastReview.body.trim());
  if (conv.lastFix) lines.push("", "----- RESPUESTA DEL AGENTE -----", conv.lastFix.body.trim());
  if (conv.human.length) {
    lines.push("", "----- COMENTARIOS HUMANOS -----");
    for (const c of conv.human) lines.push(`[${c.who}, ${c.when}]`, c.text, "");
  }
  return result("review", lines);
}

// ---------- main ----------

function parseArgs(argv) {
  const opts = { wait: false, maxMinutes: 8, interval: 60 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--role") opts.role = argv[++i];
    else if (a === "--wait") opts.wait = true;
    else if (a === "--max-minutes") opts.maxMinutes = Number(argv[++i]);
    else if (a === "--interval") opts.interval = Number(argv[++i]);
    else if (a === "-h" || a === "--help") opts.help = true;
    else throw new Error(`Argumento desconocido: ${a}\n\n${USAGE}`);
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) return console.log(USAGE);
  if (![...DEV_ROLES, "reviewer"].includes(opts.role)) throw new Error(`Rol no válido: ${opts.role ?? "(ninguno)"}\n\n${USAGE}`);

  const deadline = Date.now() + opts.maxMinutes * 60_000;
  for (;;) {
    const s = snapshot();
    const res = opts.role === "reviewer" ? decideReviewer(s) : decideDev(opts.role, s);
    const keepWaiting = opts.wait && res.action === "wait" && Date.now() + opts.interval * 1000 < deadline;
    if (!keepWaiting) {
      console.log(res.text);
      return;
    }
    await sleep(opts.interval * 1000);
  }
}

main().catch((err) => {
  console.log(`ACTION: error\n${err.message}\n\nComprueba: gh auth status, que estás dentro del repo y que hay conexión.`);
  process.exit(1);
});
