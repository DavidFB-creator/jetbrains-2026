// «Alumnitos» (#214): an original character per student, drawn with code (components/ui/alumnito*).
// One body for everybody, so every costume fits. Everything is free to choose from day one: an
// alumnito never earns, levels up or unlocks anything. No points, levels, rankings or comparisons.

/**
 * Body colours. `cuerpo` is the fill, `borde` the outline (a darker shade of the same colour).
 * Contrast (checked in catalogo.test.ts): the outline against the light canvas and the fill
 * against the dark one, at least 3:1 each, so the alumnito stands out in both themes.
 */
export const COLORES = [
  { id: "verde", nombre: "verde", cuerpo: "#22c55e", borde: "#15803d" },
  { id: "azul", nombre: "azul", cuerpo: "#3b82f6", borde: "#1d4ed8" },
  { id: "morado", nombre: "morado", cuerpo: "#a855f7", borde: "#7e22ce" },
  { id: "naranja", nombre: "naranja", cuerpo: "#f97316", borde: "#c2410c" },
  { id: "rosa", nombre: "rosa", cuerpo: "#ec4899", borde: "#be185d" },
  { id: "amarillo", nombre: "amarillo", cuerpo: "#facc15", borde: "#a16207" },
  { id: "turquesa", nombre: "turquesa", cuerpo: "#14b8a6", borde: "#0f766e" },
  { id: "rojo", nombre: "rojo", cuerpo: "#ef4444", borde: "#b91c1c" },
] as const;

/** Eyes. The expression never changes with how the student is doing. */
export const OJOS = [
  { id: "redondos", nombre: "ojos redondos" },
  { id: "sonrientes", nombre: "ojos sonrientes" },
  { id: "pestanas", nombre: "ojos con pestañas" },
  { id: "gafas", nombre: "gafas" },
] as const;

/** Antennas: the radar one is the app's. */
export const ANTENAS = [
  { id: "radar", nombre: "antena de radar" },
  { id: "bola", nombre: "antena de bola" },
  { id: "rayo", nombre: "antena de rayo" },
] as const;

/** A costume item: an SVG of the same 256 × 256 canvas, drawn on its anchor (see ANCLAS). */
export type Objeto = { id: string; nombre: string; archivo: string };

export const RANURAS = ["sombrero", "traje", "zapatos"] as const;
export type Ranura = (typeof RANURAS)[number];

/** The items of each slot: empty until the costumes issue. `nombre` reads after «con» («con gorra»). */
export const OBJETOS: Record<Ranura, readonly Objeto[]> = {
  sombrero: [],
  traje: [],
  zapatos: [],
};

/**
 * Fixed anchors on the 256 × 256 canvas, where each slot's items are drawn (y from the top).
 * The face has its own band that no costume covers, so the alumnito always keeps its face.
 * public/alumnitos/plantilla-anclas.svg shows them over the base body.
 */
export const ANCLAS = {
  sombrero: { y0: 0, y1: 96, nota: "la cabeza y la antena" },
  cara: { y0: 96, y1: 136, nota: "los ojos y la boca: ningún disfraz la tapa" },
  traje: { y0: 136, y1: 206, nota: "el tronco y los brazos" },
  zapatos: { y0: 206, y1: 256, nota: "los pies" },
} as const;

/** Drawing order, from the back to the front. */
export const CAPAS = ["piernas", "zapatos", "antena", "cuerpo", "traje", "brazos", "cara", "sombrero"] as const;

export type ColorId = (typeof COLORES)[number]["id"];
export type OjosId = (typeof OJOS)[number]["id"];
export type AntenaId = (typeof ANTENAS)[number]["id"];

export const COLOR_IDS = COLORES.map((c) => c.id) as [ColorId, ...ColorId[]];
export const OJOS_IDS = OJOS.map((o) => o.id) as [OjosId, ...OjosId[]];
export const ANTENA_IDS = ANTENAS.map((a) => a.id) as [AntenaId, ...AntenaId[]];

export const colorDe = (id: ColorId) => COLORES.find((c) => c.id === id)!;
export const objetoDe = (ranura: Ranura, id: string | null | undefined) =>
  id ? OBJETOS[ranura].find((o) => o.id === id) : undefined;
