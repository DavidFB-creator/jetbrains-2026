/** Pure part of `npm run smoke` (scripts/smoke.ts): the result of each check and the summary. */

/** One check against the running app: passed, failed, or skipped (with why). */
export type SmokeResult = { name: string; status: "ok" | "fallo" | "omitido"; detail: string };

const MARK = { ok: "✅", fallo: "❌", omitido: "⏭" } as const;

export function formatResult(r: SmokeResult): string {
  return `${MARK[r.status]} ${r.name}${r.detail ? ` · ${r.detail}` : ""}`;
}

export function smokeSummary(results: readonly SmokeResult[]): { failed: number; line: string } {
  const failed = results.filter((r) => r.status === "fallo").length;
  const passed = results.filter((r) => r.status === "ok").length;
  const skipped = results.length - failed - passed;
  const extra = skipped > 0 ? ` (${skipped} ${skipped === 1 ? "omitida" : "omitidas"})` : "";
  return {
    failed,
    line:
      failed === 0
        ? `✔ La app compilada responde bien: ${passed} de ${results.length} comprobaciones${extra}.`
        : `✘ Han fallado ${failed} de ${results.length} comprobaciones${extra}. Mira las líneas con ❌.`,
  };
}
