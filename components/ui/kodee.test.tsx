import { existsSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Kodee, KODEE_POSES, kodeeImage } from "./kodee";

describe("Kodee (#197)", () => {
  it("es decorativo: alt vacío y aria-hidden", () => {
    const html = renderToStaticMarkup(<Kodee pose="saludo" />);
    expect(html).toContain('alt=""');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('src="/kodee/saludo.svg"');
  });

  it("los GIF animados llevan una imagen fija para «reducir movimiento» y no pasan de 128 px", () => {
    const html = renderToStaticMarkup(<Kodee pose="corriendo-1" size="lg" />);
    expect(html).toContain('<source media="(prefers-reduced-motion: reduce)" srcSet="/kodee/sentado.svg"/>');
    expect(html).toContain('width="128"');
    expect(renderToStaticMarkup(<Kodee pose="saludo" size="lg" />)).toContain('width="160"');
  });

  it("cada pose apunta a un fichero que está en public/kodee", () => {
    expect(KODEE_POSES).toHaveLength(21);
    for (const pose of KODEE_POSES) {
      const { src, quieto } = kodeeImage(pose);
      for (const file of [src, quieto].filter(Boolean) as string[]) {
        expect(existsSync(path.join("public", file)), `${pose}: ${file}`).toBe(true);
      }
    }
  });

  it("una pose desconocida es un error de tipo", () => {
    // @ts-expect-error «dibujando» no tiene fichero en el zip oficial: no es una pose.
    expect(() => renderToStaticMarkup(<Kodee pose="dibujando" />)).toThrow();
  });
});
