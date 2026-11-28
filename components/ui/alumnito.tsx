// «Alumnitos» (#214): each student's own Kodee. The official standing Kodee of JetBrains
// (public/alumnitos/kodee-de-pie.svg), adapted with JetBrains' permission: its paths as they are
// (lib/alumnitos/kodee-de-pie.ts), only the body's purple changed for the chosen colour. It never
// reacts to how the student is doing, and it never earns or unlocks anything.
//
// On a 256 × 256 canvas, layers from the back to the front (CAPAS): the official Kodee (in its own
// order: arms, body, legs, visor, eyes and mouth), then shoes → neck → hat → hand. Costume items
// are images of the same canvas, drawn inside their anchor (ANCLAS in lib/alumnitos/catalogo.ts).
import type { ReactNode } from "react";
import { describirApariencia, type Apariencia } from "@/lib/alumnitos/apariencia";
import { ANCLAS, CAPAS, colorDe, objetoDe, type Ranura } from "@/lib/alumnitos/catalogo";
import { KODEE_PARTES, KODEE_VIEWBOX, type Tinta } from "@/lib/alumnitos/kodee-de-pie";

export const SIZES = { sm: 40, md: 96, lg: 192 } as const;

/** The official Kodee, with the body in `cuerpo`. Visor black and eyes and mouth white, as in the file. */
function Kodee({ cuerpo }: { cuerpo: string }) {
  const relleno: Record<Tinta, string> = { cuerpo, visor: "#000000", blanco: "#FFFFFF" };
  return (
    <svg x="0" y="0" width="256" height="256" viewBox={KODEE_VIEWBOX}>
      {KODEE_PARTES.map((p, i) => (
        <path key={i} d={p.d} fill={relleno[p.tinta]} />
      ))}
    </svg>
  );
}

/** A costume item: an image of the same canvas, already inside its anchor. */
function Objeto({ ranura, id }: { ranura: Ranura; id: string | null }) {
  const objeto = objetoDe(ranura, id);
  return objeto ? <image href={objeto.archivo} x="0" y="0" width="256" height="256" data-ranura={ranura} /> : null;
}

/** The layers, in CAPAS order. */
export function AlumnitoCapas({ apariencia }: { apariencia: Apariencia }) {
  const capa = {
    kodee: <Kodee cuerpo={colorDe(apariencia.color).cuerpo} />,
    zapatos: <Objeto ranura="zapatos" id={apariencia.zapatos} />,
    cuello: <Objeto ranura="cuello" id={apariencia.cuello} />,
    sombrero: <Objeto ranura="sombrero" id={apariencia.sombrero} />,
    mano: <Objeto ranura="mano" id={apariencia.mano} />,
  } satisfies Record<(typeof CAPAS)[number], ReactNode>;
  return (
    <>
      {CAPAS.map((nombre) => (
        <g key={nombre} data-capa={nombre}>
          {capa[nombre]}
        </g>
      ))}
    </>
  );
}

/**
 * `<Alumnito apariencia={…} size="sm|md|lg" />`. Decorative by default (aria-hidden): the name
 * next to it already says who it is. With `etiqueta`, role="img" and its description
 * («Kodee verde con gorra de béisbol y botas de agua»), or the text you pass.
 */
export function Alumnito({
  apariencia,
  size = "md",
  etiqueta,
  className = "",
}: {
  apariencia: Apariencia;
  size?: keyof typeof SIZES;
  etiqueta?: boolean | string;
  className?: string;
}) {
  const px = SIZES[size];
  const label = etiqueta === true ? describirApariencia(apariencia) : typeof etiqueta === "string" ? etiqueta : null;
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
  return (
    <svg viewBox="0 0 256 256" width={px} height={px} focusable="false" className={`shrink-0 ${className}`} data-alumnito {...a11y}>
      <AlumnitoCapas apariencia={apariencia} />
    </svg>
  );
}

const COLOR_ANCLA = { sombrero: "#0369a1", cara: "#b45309", cuello: "#7e22ce", zapatos: "#047857", mano: "#be123c" } as const;

/**
 * public/alumnitos/plantilla-anclas.svg: the official Kodee with the anchors marked, to draw the
 * costumes on. alumnito.test.tsx checks the file is up to date (`vitest -u` regenerates it).
 */
export function PlantillaAnclas() {
  const base: Apariencia = { color: "morado", sombrero: null, cuello: null, zapatos: null, mano: null };
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="512" height="512">
      <rect width="256" height="256" fill="#ffffff" />
      <g opacity="0.5">
        <AlumnitoCapas apariencia={base} />
      </g>
      {(Object.keys(ANCLAS) as (keyof typeof ANCLAS)[]).map((nombre) => {
        const { x0, x1, y0, y1 } = ANCLAS[nombre];
        return (
          <g key={nombre}>
            <rect x={x0 + 1} y={y0 + 1} width={x1 - x0 - 2} height={y1 - y0 - 2} fill="none" stroke={COLOR_ANCLA[nombre]} strokeWidth="1.5" strokeDasharray="5 4" />
            <text fontFamily="sans-serif" fill={COLOR_ANCLA[nombre]}>
              <tspan x={x0 + 4} y={y0 + 11} fontSize="8.5" fontWeight="700">
                {nombre}
              </tspan>
              <tspan x={x0 + 4} y={y0 + 20} fontSize="6.5">
                {`x ${x0}–${x1} · y ${y0}–${y1}`}
              </tspan>
            </text>
          </g>
        );
      })}
      <text x="4" y="252" fontFamily="sans-serif" fontSize="6.5" fill="#374151">
        {`capas, de atrás adelante: ${CAPAS.join(", ")}`}
      </text>
    </svg>
  );
}
