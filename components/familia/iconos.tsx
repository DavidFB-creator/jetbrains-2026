// Line icons for the families' screens and «Escribe al profe» (#200), drawn like
// components/ui/iconos.tsx. Decorative: the text next to them says the same.
import type { ReactNode } from "react";

function Icono({ children, className = "size-5" }: { children: ReactNode; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

type Props = { className?: string };

/** A message to the teacher: an envelope. */
export const IconoSobre = ({ className }: Props) => (
  <Icono className={className}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3.5 6.5L12 13l8.5-6.5" />
  </Icono>
);

export const IconoCerrar = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icono>
);

/** Leaving: a door with an arrow. */
export const IconoSalir = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
    <path d="M10 16l-4-4 4-4M6 12h10" />
  </Icono>
);

/** What it has understood: a light bulb. */
export const IconoBombilla = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M9 18h6M10 21h4" />
    <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.9V16h5v-.2c0-.8.4-1.5 1-1.9A6 6 0 0 0 12 3z" />
  </Icono>
);

/** What it is working on: a sprout. */
export const IconoBrote = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M12 21v-9" />
    <path d="M12 12c0-4-3-6-7-6 0 4 3 6 7 6zM12 14c0-3.5 2.5-5.5 6-5.5 0 3.5-2.5 5.5-6 5.5z" />
  </Icono>
);

/** The class diary (#216): a framed picture, the day's whiteboard. */
export const IconoDiario = ({ className }: Props) => (
  <Icono className={className}>
    <rect x="3" y="4" width="18" height="13" rx="2" />
    <path d="M7 13l3-3 2.5 2.5L16 9" />
    <path d="M9 21h6M12 17v4" />
  </Icono>
);
