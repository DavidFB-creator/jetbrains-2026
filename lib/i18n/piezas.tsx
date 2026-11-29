import { Fragment, type ReactNode } from "react";

/**
 * A translated text with elements inside (#273): «Lo escribe {comando} al arrancar» with
 * `{ comando: <code>npm run demo:preparar</code> }`. Each language puts the pieces where it needs them.
 */
export function piezas(texto: string, nodos: Record<string, ReactNode>): ReactNode {
  return texto.split(/(\{\w+\})/).map((parte, i) => {
    const nombre = parte.match(/^\{(\w+)\}$/)?.[1];
    return <Fragment key={i}>{nombre && nombre in nodos ? nodos[nombre] : parte}</Fragment>;
  });
}
