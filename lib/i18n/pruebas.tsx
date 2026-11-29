import type { ReactNode } from "react";
import { ProveedorIdioma } from "./cliente";
import type { Idioma } from "./idiomas";
import { DICCIONARIOS } from "./traducir";

/** For component tests: renders `node` in a language (Spanish, the one most tests were written in). */
export function enIdioma(node: ReactNode, idioma: Idioma = "es") {
  return (
    <ProveedorIdioma idioma={idioma} diccionario={DICCIONARIOS[idioma]}>
      {node}
    </ProveedorIdioma>
  );
}
