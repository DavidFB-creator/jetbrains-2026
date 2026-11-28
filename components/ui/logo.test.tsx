import { readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LogoRadar } from "./iconos";

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

describe("logo de la app: la cara de Kodee (#208)", () => {
  it("es decorativo y usa la cabeza oficial de Kodee", () => {
    const html = renderToStaticMarkup(<LogoRadar className="size-7" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('alt=""');
    expect(html).toContain('src="/kodee/cabeza.svg"');
    expect(read("public/kodee/cabeza.svg")).toContain('viewBox="0 0 21 17.8"');
  });

  it("el favicon lleva la misma cabeza oficial, con sus colores, y el aviso de la licencia", () => {
    const official = read("public/kodee/cabeza.svg");
    const icon = read("app/icon.svg");
    const paths = [...official.matchAll(/ d="([^"]+)"/g)].map((m) => m[1].replace(/\s+/g, " "));
    expect(paths.length).toBe(4);
    for (const d of paths) expect(icon.replace(/\s+/g, " ")).toContain(d);
    expect(icon).toContain("#7F52FF");
    expect(icon).toContain("Kodee by JetBrains s.r.o. is licensed under CC BY 4.0");
  });
});
