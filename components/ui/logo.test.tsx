import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LogoRadar } from "./iconos";

const file = (name: string) => path.join(process.cwd(), name);

describe("logo de la app: la cabeza de Kodee del zip oficial, tal cual (#208)", () => {
  it("es solo la imagen oficial, decorativa y sin nada alrededor", () => {
    // React 19 adds a <link rel="preload"> for the image when rendering: not part of the logo.
    const html = renderToStaticMarkup(<LogoRadar className="size-7" />).replace(/^<link [^>]*>/, "");
    expect(html).toMatch(/^<img [^>]*>$/); // nothing wrapped around it: no tile, no background
    expect(html).toContain('src="/kodee/cabeza.svg"');
    expect(html).toContain('alt=""');
    expect(html).toContain('aria-hidden="true"');
  });

  it("el favicon es el mismo fichero oficial, byte a byte, y no hay otro icono hecho a mano", () => {
    expect(readFileSync(file("app/icon.svg")).equals(readFileSync(file("public/kodee/cabeza.svg")))).toBe(true);
    expect(readFileSync(file("public/kodee/cabeza.svg"), "utf8")).toContain("Adobe Illustrator"); // as exported by JetBrains
    expect(existsSync(file("app/favicon.ico"))).toBe(false);
  });
});
