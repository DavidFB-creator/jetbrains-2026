// «Alumnitos» (#214): each student's own little character, drawn with code (no AI, no images).
// One body for everybody on a 256 × 256 canvas, so every costume fits: a rounded creature with a
// radar antenna (the app's theme), two eyes and short arms and legs. It never reacts to how the
// student is doing, and it never earns or unlocks anything.
//
// Layers, from the back to the front (CAPAS): legs → shoes → antenna → body → outfit → arms →
// face → hat. The antenna goes behind the body so the head hides its base. Costume items are
// SVGs of the same canvas, drawn on their anchor (ANCLAS in lib/alumnitos/catalogo.ts).
import type { ReactNode } from "react";
import { describirApariencia, type Apariencia } from "@/lib/alumnitos/apariencia";
import { ANCLAS, CAPAS, colorDe, objetoDe, type AntenaId, type OjosId, type Ranura } from "@/lib/alumnitos/catalogo";

type Tinta = { cuerpo: string; borde: string };

/** Lines of the face (pupils, mouth): almost black, readable on every body colour. */
const TINTA = "#111827";
const SW = 5; // outline width

export const SIZES = { sm: 40, md: 96, lg: 192 } as const;

const contorno = (c: Tinta) => ({ fill: c.cuerpo, stroke: c.borde, strokeWidth: SW, strokeLinejoin: "round" as const });

function Piernas({ c }: { c: Tinta }) {
  return (
    <g>
      <rect x="94" y="188" width="26" height="48" rx="12" {...contorno(c)} />
      <rect x="136" y="188" width="26" height="48" rx="12" {...contorno(c)} />
      {/* The feet, under the shoes slot. */}
      <ellipse cx="106" cy="238" rx="20" ry="11" fill={c.borde} />
      <ellipse cx="150" cy="238" rx="20" ry="11" fill={c.borde} />
    </g>
  );
}

function Antena({ tipo, c }: { tipo: AntenaId; c: Tinta }) {
  const palo = <line x1="128" y1="70" x2="128" y2="34" stroke={c.borde} strokeWidth={SW} strokeLinecap="round" />;
  switch (tipo) {
    case "radar":
      return (
        <g>
          {palo}
          {/* A small dish facing up, tilted, with its feed and receiver: the app's radar. */}
          <g transform="rotate(-18 128 34)">
            <path d="M106 32 C110 50 146 50 150 32 Z" {...contorno(c)} />
            <line x1="128" y1="40" x2="128" y2="16" stroke={c.borde} strokeWidth="4" strokeLinecap="round" />
            <circle cx="128" cy="14" r="5" fill={c.borde} />
          </g>
        </g>
      );
    case "bola":
      return (
        <g>
          {palo}
          <circle cx="128" cy="24" r="11" {...contorno(c)} />
          <circle cx="124" cy="20" r="3" fill="#ffffff" fillOpacity="0.8" />
        </g>
      );
    case "rayo":
      return <polygon points="134,6 110,42 125,42 118,72 146,30 131,30 141,6" {...contorno(c)} />;
  }
}

function Cuerpo({ c }: { c: Tinta }) {
  return (
    <g>
      <path
        d="M128 60 C176 60 204 92 206 138 C208 182 184 206 128 206 C72 206 48 182 50 138 C52 92 80 60 128 60 Z"
        {...contorno(c)}
      />
      {/* A lighter belly. */}
      <ellipse cx="128" cy="170" rx="42" ry="27" fill="#ffffff" fillOpacity="0.22" />
    </g>
  );
}

function Brazos({ c }: { c: Tinta }) {
  // Each arm: a wide line in the outline colour and a narrower one in the body colour on top.
  const brazo = (x1: number, x2: number) => (
    <g>
      <line x1={x1} y1="142" x2={x2} y2="176" stroke={c.borde} strokeWidth="24" strokeLinecap="round" />
      <line x1={x1} y1="142" x2={x2} y2="176" stroke={c.cuerpo} strokeWidth="14" strokeLinecap="round" />
    </g>
  );
  return (
    <g>
      {brazo(58, 36)}
      {brazo(198, 220)}
    </g>
  );
}

const OJO_I = 106;
const OJO_D = 150;
const OJO_Y = 108;

function Ojo({ x, pupila = 6.5 }: { x: number; pupila?: number }) {
  return (
    <g>
      <circle cx={x} cy={OJO_Y} r="14" fill="#ffffff" stroke={TINTA} strokeWidth="3" />
      <circle cx={x + 1} cy={OJO_Y + 2} r={pupila} fill={TINTA} />
      <circle cx={x + 3} cy={OJO_Y - 1} r="2" fill="#ffffff" />
    </g>
  );
}

function Cara({ ojos }: { ojos: OjosId }) {
  const linea = { stroke: TINTA, strokeLinecap: "round" as const, fill: "none" };
  let par: ReactNode;
  switch (ojos) {
    case "redondos":
      par = [<Ojo key="i" x={OJO_I} />, <Ojo key="d" x={OJO_D} />];
      break;
    case "sonrientes":
      par = [OJO_I, OJO_D].map((x) => (
        <path key={x} d={`M${x - 11} ${OJO_Y + 3} Q${x} ${OJO_Y - 11} ${x + 11} ${OJO_Y + 3}`} strokeWidth="5" {...linea} />
      ));
      break;
    case "pestanas":
      par = [OJO_I, OJO_D].map((x) => (
        <g key={x}>
          <Ojo x={x} />
          <path
            d={`M${x - 10} ${OJO_Y - 10} L${x - 15} ${OJO_Y - 17} M${x} ${OJO_Y - 14} L${x} ${OJO_Y - 22} M${x + 10} ${OJO_Y - 10} L${x + 15} ${OJO_Y - 17}`}
            strokeWidth="3"
            {...linea}
          />
        </g>
      ));
      break;
    case "gafas":
      par = (
        <g>
          <Ojo x={OJO_I} pupila={5.5} />
          <Ojo x={OJO_D} pupila={5.5} />
          <circle cx={OJO_I} cy={OJO_Y} r="19" stroke={TINTA} strokeWidth="4" fill="#ffffff" fillOpacity="0.12" />
          <circle cx={OJO_D} cy={OJO_Y} r="19" stroke={TINTA} strokeWidth="4" fill="#ffffff" fillOpacity="0.12" />
          <line x1={OJO_I + 19} y1={OJO_Y} x2={OJO_D - 19} y2={OJO_Y} stroke={TINTA} strokeWidth="4" />
        </g>
      );
      break;
  }
  return (
    <g>
      {par}
      {/* The mouth: always the same small smile. */}
      <path d="M117 129 Q128 137 139 129" strokeWidth="4" {...linea} />
    </g>
  );
}

/** A costume item: an SVG of the same canvas, already drawn on its anchor. */
function Objeto({ ranura, id }: { ranura: Ranura; id: string | null }) {
  const objeto = objetoDe(ranura, id);
  return objeto ? <image href={objeto.archivo} x="0" y="0" width="256" height="256" data-ranura={ranura} /> : null;
}

/** The layers, in CAPAS order. */
export function AlumnitoCapas({ apariencia }: { apariencia: Apariencia }) {
  const c = colorDe(apariencia.color);
  const capa = {
    piernas: <Piernas c={c} />,
    zapatos: <Objeto ranura="zapatos" id={apariencia.zapatos} />,
    antena: <Antena tipo={apariencia.antena} c={c} />,
    cuerpo: <Cuerpo c={c} />,
    traje: <Objeto ranura="traje" id={apariencia.traje} />,
    brazos: <Brazos c={c} />,
    cara: <Cara ojos={apariencia.ojos} />,
    sombrero: <Objeto ranura="sombrero" id={apariencia.sombrero} />,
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
 * («Alumnito verde con gorra y botas de agua»), or the text you pass.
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

const COLOR_ANCLA = { sombrero: "#0369a1", cara: "#b45309", traje: "#7e22ce", zapatos: "#047857" } as const;

/**
 * public/alumnitos/plantilla-anclas.svg: the base body with the anchors marked, to draw the
 * costumes on. alumnito.test.tsx checks the file is up to date (`vitest -u` regenerates it).
 */
export function PlantillaAnclas() {
  const base: Apariencia = { color: "verde", ojos: "redondos", antena: "radar", sombrero: null, traje: null, zapatos: null };
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="512" height="512">
      <rect width="256" height="256" fill="#ffffff" />
      <g opacity="0.55">
        <AlumnitoCapas apariencia={base} />
      </g>
      {(Object.keys(ANCLAS) as (keyof typeof ANCLAS)[]).map((nombre) => {
        const { y0, y1 } = ANCLAS[nombre];
        return (
          <g key={nombre}>
            <rect x="2" y={y0 + 1} width="252" height={y1 - y0 - 2} fill="none" stroke={COLOR_ANCLA[nombre]} strokeWidth="1.5" strokeDasharray="5 4" />
            <text x="6" y={y0 + 12} fontFamily="sans-serif" fontSize="10" fontWeight="700" fill={COLOR_ANCLA[nombre]}>
              {`${nombre} · y ${y0}–${y1}`}
            </text>
          </g>
        );
      })}
      {/* The layer order, in short lines where nothing is drawn (top left). */}
      <text fontFamily="sans-serif" fontSize="6.5" fill="#374151">
        {["capas, de atrás adelante:", CAPAS.slice(0, 3).join(", ") + ",", CAPAS.slice(3, 6).join(", ") + ",", CAPAS.slice(6).join(", ")].map(
          (linea, i) => (
            <tspan key={i} x="6" y={26 + i * 8}>
              {linea}
            </tspan>
          ),
        )}
      </text>
    </svg>
  );
}
