import { existsSync, readFileSync } from "node:fs";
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
    expect(KODEE_POSES).toHaveLength(22); // las 22 del post, con «Drawing» adaptada (#212)
    for (const pose of KODEE_POSES) {
      const { src, quieto } = kodeeImage(pose);
      for (const file of [src, quieto].filter(Boolean) as string[]) {
        expect(existsSync(path.join("public", file)), `${pose}: ${file}`).toBe(true);
      }
    }
  });

  it("una pose desconocida es un error de tipo", () => {
    // @ts-expect-error «volando» no es ninguna de las poses.
    expect(() => renderToStaticMarkup(<Kodee pose="volando" />)).toThrow();
  });

  it("«Drawing» (#212): WebP sin pérdida, con transparencia y nunca más grande que su tamaño natural", () => {
    const html = renderToStaticMarkup(<Kodee pose="dibujando" size="lg" />);
    expect(html).toContain('src="/kodee/dibujando.webp"');
    expect(html).toContain("object-contain"); // no es cuadrada: mantiene sus proporciones
    // Cabecera de un WebP sin pérdida (VP8L): ancho y alto menos 1 en 14 bits cada uno, y un bit de alfa.
    const file = readFileSync(path.join("public", "kodee", "dibujando.webp"));
    expect([file.toString("ascii", 0, 4), file.toString("ascii", 8, 12), file.toString("ascii", 12, 16)]).toEqual(["RIFF", "WEBP", "VP8L"]);
    const bits = file.readUInt32LE(21);
    const [width, height, alpha] = [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1, (bits >> 28) & 1];
    expect(alpha).toBe(1);
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(160); // lg, el tamaño más grande: nunca se amplía
  });
});
