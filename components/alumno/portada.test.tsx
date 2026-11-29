import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ElegirEntrada } from "./portada";

describe("«¿Quién eres?» de la portada (#243)", () => {
  it("cada tarjeta lleva su Kodee del mismo juego: alumno, profe y familia, en ese orden", () => {
    const html = renderToStaticMarkup(<ElegirEntrada sesiones={{ alumno: "Lucía", profe: true, familia: "Adrián Castro" }} />);
    expect([...html.matchAll(/data-kodee="([^"]+)"/g)].map((m) => m[1])).toEqual(["tarjeta-alumno", "tarjeta-profe", "tarjeta-familia"]);
  });
});
