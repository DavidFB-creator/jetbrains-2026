import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { describirApariencia } from "./apariencia";
import { ANCLAS, OBJETOS, OBJETOS_SECRETOS, RANURAS } from "./catalogo";

const PUBLIC = path.join(process.cwd(), "public");
// With the secret costume (#259): the same checks of file, anchor and size.
const todos = RANURAS.flatMap((r) => [...OBJETOS[r], ...OBJETOS_SECRETOS[r]]);

describe("disfraces de los alumnitos (#215)", () => {
  it("29 objetos: 8 sombreros, 8 para el cuello, 6 zapatos y 7 para la mano (con el logo de la HackEPS, #304), con ids únicos", () => {
    expect(RANURAS.map((r) => OBJETOS[r].length)).toEqual([8, 8, 6, 7]);
    expect(RANURAS.map((r) => OBJETOS_SECRETOS[r].map((o) => o.id))).toEqual([["capucha-capibara"], [], [], ["mandarina"]]); // #259
    expect(new Set(todos.map((o) => o.id)).size).toBe(todos.length);
  });

  it("cada objeto tiene su fichero, y no hay ficheros sueltos que no estén en el catálogo", () => {
    for (const o of todos) {
      expect(o.archivo, o.id).toBe(`/alumnitos/disfraces/${o.ranura}/${o.id}.webp`);
      expect(existsSync(path.join(PUBLIC, o.archivo)), o.archivo).toBe(true);
    }
    const ficheros = RANURAS.flatMap((r) => readdirSync(path.join(PUBLIC, "alumnitos", "disfraces", r)).map((f) => `/alumnitos/disfraces/${r}/${f}`));
    expect(ficheros.sort()).toEqual(todos.map((o) => o.archivo).sort());
  });

  it("ninguno sale de su ancla: ni un píxel visible fuera de su rectángulo (y así nunca tapan la cara)", async () => {
    for (const o of todos) {
      const { data, info } = await sharp(path.join(PUBLIC, o.archivo)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      expect([info.width, info.height], o.id).toEqual([256, 256]);
      const { x0, x1, y0, y1 } = ANCLAS[o.ranura];
      let fuera = 0;
      let dentro = 0;
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
        if (data[(y * 256 + x) * 4 + 3] === 0) continue;
        if (x < x0 || x >= x1 || y < y0 || y >= y1) fuera++;
        else dentro++;
      }
      expect(fuera, `${o.id}: píxeles fuera de su ancla`).toBe(0);
      expect(dentro, `${o.id}: está vacío`).toBeGreaterThan(200);
    }
  });

  it("transparentes alrededor (las esquinas del lienzo) y menos de 1 MB entre todos", async () => {
    let total = 0;
    for (const o of todos) {
      const file = path.join(PUBLIC, o.archivo);
      total += statSync(file).size;
      const { data } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      for (const i of [0, 255, 255 * 256, 256 * 256 - 1]) expect(data[i * 4 + 3], `${o.id}: esquina`).toBe(0);
    }
    expect(total).toBeLessThan(1_000_000);
  });

  it("el aria-label los nombra", () => {
    expect(
      describirApariencia({ color: "verde", sombrero: "gorra-beisbol", cuello: "pajarita", zapatos: "botas-agua", mano: "globo" }),
    ).toBe("Kodee verde con gorra de béisbol, pajarita, botas de agua amarillas y un globo");
  });
});
