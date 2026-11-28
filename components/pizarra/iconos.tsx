// Line icons of the whiteboard (#201), drawn like components/ui/iconos.tsx. Decorative:
// the buttons say the same in their name.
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

/** A whiteboard on its stand. */
export const IconoPizarra = ({ className }: Props) => (
  <Icono className={className}>
    <rect x="3" y="4" width="18" height="12" rx="1.5" />
    <path d="M8 20l2-4M16 20l-2-4M7 12l3-3 2 2 4-4" />
  </Icono>
);

export const IconoGoma = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M16.5 4.5l3 3a2 2 0 0 1 0 2.8L11 19H7l-2.5-2.5a2 2 0 0 1 0-2.8l9.2-9.2a2 2 0 0 1 2.8 0z" />
    <path d="M9 9l6 6M11 19h9" />
  </Icono>
);

export const IconoDeshacer = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M9 14L4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Icono>
);

export const IconoRehacer = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M15 14l5-5-5-5" />
    <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
  </Icono>
);

export const IconoPapelera = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M4 7h16M10 11v6M14 11v6M9 7V4h6v3" />
    <path d="M6 7l1 13h10l1-13" />
  </Icono>
);

export const IconoCerrar = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icono>
);
