// The shoes cover Kodee's whole foot (#303): with each shoe on, no pixel of the foot shows. The
// foot is the bar at the end of each leg (y ≥ 129.9 in Kodee's 150 viewBox, the same in every
// body colour: only its fill changes). A pixel «shows» when more than ~10 % of its colour comes
// through the shoe: Kodee's alpha × the shoe's transparency.
import path from "node:path";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { OBJETOS } from "./catalogo";
import { KODEE_PARTES, KODEE_VIEWBOX } from "./kodee-de-pie";

const PUBLIC = path.join(process.cwd(), "public");
const SIZE = 256;
const FOOT_Y = Math.floor((129.9 * SIZE) / 150);
const SEEN = 25; // of 255

let foot: Uint8Array;
beforeAll(async () => {
  // Only the legs (each ends in its foot), drawn as Alumnito draws Kodee: its viewBox on 256 × 256.
  const legs = KODEE_PARTES.filter((p) => p.tinta === "cuerpo").filter((p) => /h-8\.7|h5\.1/.test(p.d));
  expect(legs).toHaveLength(2);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="${KODEE_VIEWBOX}">${legs.map((p) => `<path d="${p.d}" fill="#000"/>`).join("")}</svg>`;
  const { data } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  foot = new Uint8Array(SIZE * SIZE);
  for (let y = FOOT_Y; y < SIZE; y++) for (let x = 0; x < SIZE; x++) foot[y * SIZE + x] = data[(y * SIZE + x) * 4 + 3];
});

const shoeAlpha = async (archivo: string) => {
  const { data } = await sharp(path.join(PUBLIC, archivo)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const alpha = new Uint8Array(SIZE * SIZE);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
  return alpha;
};

/** The foot's pixels that show with this shoe on, the shoe moved (dx, dy) pixels. */
function visibles(alpha: Uint8Array, dx = 0, dy = 0): number {
  let n = 0;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const ka = foot[y * SIZE + x];
    if (!ka) continue;
    const sx = x - dx, sy = y - dy;
    const sa = sx < 0 || sy < 0 || sx >= SIZE || sy >= SIZE ? 0 : alpha[sy * SIZE + sx];
    if ((ka * (255 - sa)) / 255 > SEEN) n++;
  }
  return n;
}

describe("los zapatos tapan el pie entero (#303)", () => {
  it("con cada zapato puesto, no se ve ningún píxel del pie de Kodee (en todos los colores)", async () => {
    for (const o of OBJETOS.zapatos) expect(visibles(await shoeAlpha(o.archivo)), o.id).toBe(0);
  });

  it("y el test lo nota: con cualquier zapato desplazado 2 px, el pie asoma", async () => {
    for (const o of OBJETOS.zapatos) {
      const alpha = await shoeAlpha(o.archivo);
      const moved = [[2, 0], [-2, 0], [0, 2], [0, -2]].map(([dx, dy]) => visibles(alpha, dx, dy));
      expect(Math.max(...moved), `${o.id}: ${moved.join(", ")}`).toBeGreaterThan(0);
    }
  });
});
