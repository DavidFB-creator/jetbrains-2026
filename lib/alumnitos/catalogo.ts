// «Alumnitos» (#214): each student's own Kodee. The official standing Kodee of JetBrains
// (public/alumnitos/kodee-de-pie.svg, unchanged), adapted with JetBrains' permission: the student
// chooses the body colour and, with the costumes issue, a hat, something round the neck, shoes and
// something in the raised hand. Everything is free to choose from day one: it never earns, levels
// up or unlocks anything. No points, levels, rankings or comparisons.

/**
 * Body colours: the official purple (#7F52FF) is replaced by this one; the visor stays black and
 * the eyes and mouth white. Kodee has no outline, so each colour has at least 3:1 against the
 * light and the dark backgrounds of the app (checked in catalogo.test.ts).
 */
export const COLORES = [
  { id: "morado", nombre: "morado", cuerpo: "#7F52FF" }, // Kodee's own
  { id: "azul", nombre: "azul", cuerpo: "#3b6cf5" },
  { id: "cian", nombre: "cian", cuerpo: "#0891b2" },
  { id: "turquesa", nombre: "turquesa", cuerpo: "#0f8a80" },
  { id: "verde", nombre: "verde", cuerpo: "#15803d" },
  { id: "lima", nombre: "lima", cuerpo: "#4d7c0f" },
  { id: "dorado", nombre: "dorado", cuerpo: "#b7791f" },
  { id: "naranja", nombre: "naranja", cuerpo: "#e1550c" },
  { id: "rojo", nombre: "rojo", cuerpo: "#dc2626" },
  { id: "rosa", nombre: "rosa", cuerpo: "#db2777" },
  { id: "fucsia", nombre: "fucsia", cuerpo: "#c026d3" },
  { id: "gris", nombre: "gris", cuerpo: "#64748b" },
] as const;

/** A costume item: an image of the same 256 × 256 canvas, drawn inside its anchor (see ANCLAS). */
export type Objeto = { id: string; nombre: string; archivo: string; ranura: Ranura };

export const RANURAS = ["sombrero", "cuello", "zapatos", "mano"] as const;
export type Ranura = (typeof RANURAS)[number];

const objeto = (ranura: Ranura, id: string, nombre: string): Objeto => ({
  id,
  nombre,
  archivo: `/alumnitos/disfraces/${ranura}/${id}.webp`,
  ranura,
});

/**
 * The items of each slot (#215): generated with AI (Codex) from our template, cut out and fitted
 * to their anchor (public/alumnitos/disfraces/<ranura>/<id>.webp, lossless WebP). Each slot takes
 * none or one. All free to choose: none is earned or rarer than another. `nombre` reads after «con».
 */
export const OBJETOS: Record<Ranura, readonly Objeto[]> = {
  sombrero: [
    objeto("sombrero", "gorra-beisbol", "gorra de béisbol"),
    objeto("sombrero", "gorro-lana", "gorro de lana con pompón"),
    objeto("sombrero", "sombrero-copa", "sombrero de copa"),
    objeto("sombrero", "casco-astronauta", "casco de astronauta"),
    objeto("sombrero", "gorro-chef", "gorro de chef"),
    objeto("sombrero", "corona-carton", "corona de cartón"),
    objeto("sombrero", "birrete", "birrete de graduación"),
    objeto("sombrero", "salacot", "gorro de explorador"),
  ],
  cuello: [
    objeto("cuello", "pajarita", "pajarita"),
    objeto("cuello", "corbata", "corbata"),
    objeto("cuello", "bufanda", "bufanda de rayas"),
    objeto("cuello", "panuelo", "pañuelo al cuello"),
    objeto("cuello", "collar-cuentas", "collar de cuentas"),
    objeto("cuello", "auriculares", "auriculares al cuello"),
    objeto("cuello", "silbato", "silbato"),
    objeto("cuello", "collar-flores", "collar de flores"), // #242: in place of «lazo», too much like the bow tie
  ],
  zapatos: [
    objeto("zapatos", "zapatillas-deportivas", "zapatillas deportivas"),
    objeto("zapatos", "botas-agua", "botas de agua amarillas"),
    objeto("zapatos", "botas-montana", "botas de montaña"),
    objeto("zapatos", "patines", "patines de ruedas"),
    objeto("zapatos", "zapatos-claque", "zapatos de claqué"),
    objeto("zapatos", "zapatillas-luces", "zapatillas con luces"),
  ],
  mano: [
    objeto("mano", "globo", "un globo"),
    objeto("mano", "banderin", "un banderín"),
    objeto("mano", "lapiz", "un lápiz"),
    objeto("mano", "varita", "una varita de estrella"),
    objeto("mano", "molinillo", "un molinillo de viento"),
    objeto("mano", "pincel", "un pincel"),
    // #304: the official logo of HackEPS's 10th edition (hackeps.dev), on a small placard.
    objeto("mano", "logo-hackeps", "un cartel de la HackEPS"),
  ],
};

/**
 * The secret costume (#259), a wink at JetBrains' fondness for capybaras: a capybara-brown body,
 * a capybara hood and a tangerine. Only students whose first name is María see it and may wear it
 * (secreto.ts), and the server enforces it. It is not earned or unlocked: for them it is there from
 * day one, like everything else, and it is never shown as anything special.
 */
export const COLORES_SECRETOS = [{ id: "capibara", nombre: "capibara", cuerpo: "#A0714F" }] as const;
export const OBJETOS_SECRETOS: Record<Ranura, readonly Objeto[]> = {
  sombrero: [objeto("sombrero", "capucha-capibara", "capucha de capibara")],
  cuello: [],
  zapatos: [],
  mano: [objeto("mano", "mandarina", "una mandarina")],
};

type Rect = { x0: number; x1: number; y0: number; y1: number; nota: string };

/**
 * Fixed anchors on the 256 × 256 canvas (x from the left, y from the top), measured on the
 * official figure: each slot's items are drawn only inside their rectangle. The face (the visor,
 * with the eyes and the mouth) is never covered. public/alumnitos/plantilla-anclas.svg shows them.
 */
export const ANCLAS = {
  sombrero: { x0: 0, x1: 256, y0: 0, y1: 70, nota: "la cabeza, entre y sobre las orejas, hasta el borde de arriba del visor" },
  cara: { x0: 53, x1: 189, y0: 70, y1: 142, nota: "el visor con los ojos (desde y 76) y la boca: ningún objeto la tapa" },
  cuello: { x0: 30, x1: 210, y0: 142, y1: 204, nota: "debajo del visor, sobre el borde del cuerpo" },
  // From y 196 (it was 206): the boots and the tap shoes go a little higher to cover the whole foot (#303).
  zapatos: { x0: 0, x1: 256, y0: 196, y1: 256, nota: "los pies y los tobillos (el izquierdo apunta a la izquierda y el derecho a la derecha)" },
  mano: { x0: 190, x1: 256, y0: 0, y1: 112, nota: "lo que sujeta con la mano levantada (su punta, hacia x 246, y 40)" },
} as const satisfies Record<Ranura | "cara", Rect>;

/** Drawing order, from the back to the front: the official Kodee (in its own order), then the items. */
export const CAPAS = ["kodee", "zapatos", "cuello", "sombrero", "mano"] as const;

type ColorNormalId = (typeof COLORES)[number]["id"];
type ColorSecretoId = (typeof COLORES_SECRETOS)[number]["id"];
export type ColorId = ColorNormalId | ColorSecretoId;
/** The colours anyone may choose; the secret ones are apart (COLOR_IDS_SECRETOS). */
export const COLOR_IDS = COLORES.map((c) => c.id) as [ColorNormalId, ...ColorNormalId[]];
export const COLOR_IDS_SECRETOS = COLORES_SECRETOS.map((c) => c.id) as [ColorSecretoId, ...ColorSecretoId[]];

// Drawing and naming know the secret ones too: who may wear them is decided in apariencia.ts.
const TODOS_LOS_COLORES = [...COLORES, ...COLORES_SECRETOS];
export const colorDe = (id: ColorId) => TODOS_LOS_COLORES.find((c) => c.id === id)!;
export const objetoDe = (ranura: Ranura, id: string | null | undefined) =>
  id ? (OBJETOS[ranura].find((o) => o.id === id) ?? OBJETOS_SECRETOS[ranura].find((o) => o.id === id)) : undefined;
