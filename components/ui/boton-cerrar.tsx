import { FOCO } from "./estilos";
import { IconoCerrar } from "./iconos";

/**
 * The close button of every dialog, panel and bubble (#368): a cross without a box, like in «Com
 * entren els alumnes», with «Tanca» as its accessible name and on hover. Without `onClick` it is a
 * submit, for a `<form method="dialog">` (Esc closes the dialog by itself too).
 * - `pequeno`: in a tight header (the search bar).
 * - `sobreAcento`: on the blue of a bubble, white with a white focus ring.
 */
export function BotonCerrar({
  etiqueta,
  onClick,
  pequeno = false,
  sobreAcento = false,
  className = "",
}: {
  /** «Tanca», in the page's language. */
  etiqueta: string;
  onClick?: () => void;
  pequeno?: boolean;
  sobreAcento?: boolean;
  className?: string;
}) {
  const tono = sobreAcento
    ? "text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
    : `text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 ${FOCO}`;
  return (
    <button
      type={onClick ? "button" : "submit"}
      onClick={onClick}
      aria-label={etiqueta}
      title={etiqueta}
      className={`grid shrink-0 place-items-center rounded-md ${pequeno ? "p-1" : "p-2"} ${tono} ${className}`}
    >
      <IconoCerrar className={pequeno ? "size-4" : "size-6"} />
    </button>
  );
}
