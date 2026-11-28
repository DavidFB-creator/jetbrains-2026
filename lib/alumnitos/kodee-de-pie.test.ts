import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { KODEE_PARTES, KODEE_VIEWBOX } from "./kodee-de-pie";

const oficial = readFileSync(path.join(process.cwd(), "public", "alumnitos", "kodee-de-pie.svg"), "utf8");

describe("el Kodee de pie es el oficial (#214)", () => {
  it("el fichero es el que exportó JetBrains (Adobe Illustrator, kotlin_mascot_2.zip)", () => {
    expect(oficial).toContain("Adobe Illustrator");
    expect(oficial).toContain(`viewBox="${KODEE_VIEWBOX}"`);
  });

  it("los trazados del módulo son los del fichero, en el mismo orden y con el mismo color", () => {
    const tinta: Record<string, string> = { st0: "cuerpo", st1: "blanco" };
    const delFichero = [...oficial.matchAll(/<path([^>]*)\/?>/g)].map((m) => ({
      tinta: tinta[(m[1].match(/class="(st\d)"/) ?? [])[1] ?? ""] ?? "visor",
      d: m[1].match(/d="([^"]+)"/)![1].replace(/\s+/g, " ").trim(),
    }));
    expect(KODEE_PARTES).toEqual(delFichero);
    expect(oficial).toContain(".st0{fill:#7F52FF;}"); // the purple each student can change
  });
});
