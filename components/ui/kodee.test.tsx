import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { MOOD_IDS, MOODS, type MoodId } from "@/lib/clase/animo";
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
    expect(KODEE_POSES).toHaveLength(31); // las 22 del post, con «Drawing» adaptada (#212), las 3 de la portada (#243) y las 6 de «¿Cómo te ha ido?» (#244)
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

describe("los Kodees de las tarjetas de la portada (#243)", () => {
  const TARJETAS = ["tarjeta-alumno", "tarjeta-profe", "tarjeta-familia"] as const;
  const fichero = (pose: (typeof TARJETAS)[number]) => path.join("public", kodeeImage(pose).src);

  it("son SVG oficiales con el mismo encuadre: el mismo cuadrado, así que la misma escala", () => {
    for (const pose of TARJETAS) {
      const svg = readFileSync(fichero(pose), "utf8");
      expect(svg, pose).toContain("Adobe Illustrator"); // el fichero del zip, no uno redibujado
      const viewBox = svg.match(/viewBox="([^"]+)"/)?.[1].split(" ").map(Number);
      expect(viewBox?.slice(2), pose).toEqual([704, 704]);
    }
  });

  it("y se ven igual: centrados, con los pies en la misma línea, del mismo alto y sin tocar el borde", async () => {
    const LADO = 256;
    const cajas = await Promise.all(
      TARJETAS.map(async (pose) => {
        const { data } = await sharp(fichero(pose), { density: (72 * LADO) / 704 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        let [x0, y0, x1, y1] = [LADO, LADO, 0, 0];
        for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) {
          if (data[(y * LADO + x) * 4 + 3] <= 8) continue;
          [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
        }
        return { pose, x0, y0, x1, y1 };
      }),
    );
    const rango = (valores: number[]) => Math.max(...valores) - Math.min(...valores);
    expect(rango(cajas.map((c) => c.y1)), "los pies, a la misma altura").toBeLessThanOrEqual(1);
    expect(rango(cajas.map((c) => c.y1 - c.y0)), "el mismo alto").toBeLessThanOrEqual(4);
    for (const c of cajas) {
      expect(Math.abs((c.x0 + c.x1) / 2 - LADO / 2), `${c.pose}: centrado`).toBeLessThanOrEqual(1);
      expect(Math.min(c.x0, c.y0, LADO - c.x1, LADO - c.y1), `${c.pose}: margen`).toBeGreaterThanOrEqual(6);
    }
  });
});

describe("los Kodees de «¿Cómo te ha ido?» (#244)", () => {
  const LADO = 256;
  const fichero = (m: MoodId) => path.join("public", "kodee", `animo-${m}.webp`);

  it("cada opción tiene el suyo: estático (sin GIF) y en WebP sin pérdida con transparencia", () => {
    for (const m of MOOD_IDS) {
      const { src, quieto } = kodeeImage(MOODS[m].pose);
      expect(src, m).toBe(`/kodee/animo-${m}.webp`);
      expect(quieto, m).toBeUndefined(); // nada que se mueva, así que no hace falta imagen fija
      const file = readFileSync(fichero(m));
      expect(file.toString("ascii", 12, 16), m).toBe("VP8L");
      expect((file.readUInt32LE(21) >> 28) & 1, `${m}: alfa`).toBe(1);
    }
  });

  it("se ven del mismo tamaño: la cara igual de grande, centrados y con los pies en la misma línea", async () => {
    const medidas = await Promise.all(
      MOOD_IDS.map(async (m) => {
        const { data, info } = await sharp(fichero(m)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
        expect([info.width, info.height], m).toEqual([LADO, LADO]);
        let [x0, y0, x1, y1] = [LADO, LADO, 0, 0];
        const negro = new Uint8Array(LADO * LADO);
        for (let p = 0; p < LADO * LADO; p++) {
          const [r, g, b, a] = data.subarray(p * 4, p * 4 + 4);
          if (a > 8) [x0, y0, x1, y1] = [Math.min(x0, p % LADO), Math.min(y0, (p / LADO) | 0), Math.max(x1, (p % LADO) + 1), Math.max(y1, ((p / LADO) | 0) + 1)];
          if (a > 200 && r < 60 && g < 60 && b < 60) negro[p] = 1;
        }
        // La cara: la mancha negra más grande, con los ojos (sus huecos) rellenos fila a fila.
        const visto = new Uint8Array(LADO * LADO);
        let cara: number[] = [];
        for (let s = 0; s < LADO * LADO; s++) {
          if (!negro[s] || visto[s]) continue;
          const mancha: number[] = [];
          const pila = [s];
          visto[s] = 1;
          while (pila.length) {
            const p = pila.pop()!;
            mancha.push(p);
            for (const q of [p % LADO ? p - 1 : -1, (p + 1) % LADO ? p + 1 : -1, p - LADO, p + LADO]) {
              if (q < 0 || q >= LADO * LADO || !negro[q] || visto[q]) continue;
              visto[q] = 1;
              pila.push(q);
            }
          }
          if (mancha.length > cara.length) cara = mancha;
        }
        const filas = new Map<number, [number, number]>();
        for (const p of cara) {
          const [y, x] = [(p / LADO) | 0, p % LADO];
          const f = filas.get(y) ?? [x, x];
          filas.set(y, [Math.min(f[0], x), Math.max(f[1], x)]);
        }
        const area = [...filas.values()].reduce((suma, [a, b]) => suma + b - a + 1, 0);
        return { m, x0, y0, x1, y1, cara: Math.sqrt(area) };
      }),
    );
    const rango = (valores: number[]) => Math.max(...valores) - Math.min(...valores);
    expect(rango(medidas.map((c) => c.y1)), "los pies, a la misma altura").toBeLessThanOrEqual(1);
    const caras = medidas.map((c) => c.cara);
    expect(Math.max(...caras) / Math.min(...caras), "la cara, del mismo tamaño").toBeLessThan(1.04);
    expect(Math.min(...caras), "y grande: más de un tercio del ancho").toBeGreaterThan(LADO / 3);
    for (const c of medidas) {
      expect(Math.abs((c.x0 + c.x1) / 2 - LADO / 2), `${c.m}: centrado`).toBeLessThanOrEqual(1);
      expect(Math.min(c.x0, c.y0, LADO - c.x1, LADO - c.y1), `${c.m}: margen`).toBeGreaterThanOrEqual(4);
    }
  });
});
