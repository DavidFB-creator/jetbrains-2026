import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { Alumnito } from "@/components/ui/alumnito";
import { pushTestSchema } from "@/lib/db/testing";
import { aparienciasDeLaClase, getApariencia } from "./servidor";

const ANA = "0b0e7c1e-6a3f-4c55-9d2e-5f1a2b3c4d5e";
// What Ana chose when that neck item still existed (#242 removes or renames some).
const guardada = { color: "rosa", sombrero: "corona-carton", cuello: "cuello-que-ya-no-existe", zapatos: "patines", mano: "globo" };

beforeAll(async () => {
  const { db, schema } = await pushTestSchema();
  // Straight into the database, as it was saved before the catalogue changed.
  await db.insert(schema.students).values({ id: ANA, name: "Ana", appearance: guardada as never });
});

describe("un accesorio que ya no está en el catálogo (#242)", () => {
  it("el alumno se carga sin él, con todo lo demás, también en el mapa de la clase", async () => {
    const esperada = { color: "rosa", sombrero: "corona-carton", cuello: null, zapatos: "patines", mano: "globo" };
    expect(await getApariencia(ANA)).toEqual(esperada);
    expect((await aparienciasDeLaClase()).get(ANA)).toEqual(esperada);
  });

  it("y su Kodee se dibuja sin esa capa, sin romper", async () => {
    const html = renderToStaticMarkup(<Alumnito apariencia={(await getApariencia(ANA))!} />);
    expect(html).not.toContain('data-ranura="cuello"');
    expect(html).toContain('data-ranura="sombrero"');
    expect(html).toContain('data-ranura="zapatos"');
  });
});
