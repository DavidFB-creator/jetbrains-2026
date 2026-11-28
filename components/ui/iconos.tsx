// Small line icons for the app. Always decorative (aria-hidden):
// the text next to them says the same.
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

/** Fix: a pencil. */
export const IconoArreglar = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M4 20h4L19 9l-4-4L4 16v4z" />
    <path d="M13.5 6.5l4 4" />
  </Icono>
);

/** Predict: an eye. */
export const IconoPredecir = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </Icono>
);

/** Parsons: lines and their order. */
export const IconoOrdenar = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M10 6h10M10 12h10M10 18h10" />
    <path d="M4 8l2-2 2 2M4 16l2 2 2-2M6 6v12" />
  </Icono>
);

export const IconoCheck = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icono>
);

export const IconoAviso = ({ className }: Props) => (
  <Icono className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5v5.5M12 16.5h.01" />
  </Icono>
);

export const IconoError = ({ className }: Props) => (
  <Icono className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9 9l6 6M15 9l-6 6" />
  </Icono>
);

export const IconoReloj = ({ className }: Props) => (
  <Icono className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icono>
);

export const IconoFlecha = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Icono>
);

export const IconoPlay = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M7 5l12 7-12 7V5z" />
  </Icono>
);

export const IconoEnviar = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M4 12l16-8-6 16-2.5-6.5L4 12z" />
    <path d="M11.5 13.5L20 4" />
  </Icono>
);

/** The Tutor: a speech bubble with a question. */
export const IconoTutor = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
    <path d="M10 8.5a2 2 0 1 1 2.8 1.8c-.5.3-.8.7-.8 1.2M12 14h.01" />
  </Icono>
);

export const IconoTrofeo = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M8 4h8v5a4 4 0 0 1-8 0V4z" />
    <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M10 17h4" />
  </Icono>
);

/** A group of students: two people. */
export const IconoGrupo = ({ className }: Props) => (
  <Icono className={className}>
    <circle cx="9" cy="8" r="3" />
    <path d="M3 20a6 6 0 0 1 12 0" />
    <path d="M16 5.5a3 3 0 0 1 0 5.5M18 14.5a6 6 0 0 1 3 5.5" />
  </Icono>
);

/** Next class: a calendar page. */
export const IconoCalendario = ({ className }: Props) => (
  <Icono className={className}>
    <rect x="4" y="5" width="16" height="15" rx="2" />
    <path d="M4 10h16M9 3v4M15 3v4" />
  </Icono>
);

/** Figures: a bar chart. */
export const IconoCifras = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" />
  </Icono>
);

export const IconoImprimir = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M7 9V3h10v6" />
    <rect x="3" y="9" width="18" height="8" rx="2" />
    <path d="M7 14h10v7H7z" />
  </Icono>
);

export const IconoDescargar = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </Icono>
);

/** File tab icon: a Python file. */
export const IconoArchivo = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M6 3h8l4 4v14H6V3z" />
    <path d="M14 3v4h4" />
  </Icono>
);

/** The app's mark: a radar (circles and a sweep), drawn for dark backgrounds. */
export function LogoRadar({ className = "size-8" }: Props) {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={className}>
      <rect width="32" height="32" rx="7" fill="#0a1f3d" />
      <circle cx="16" cy="16" r="10.5" fill="none" stroke="#ffffff" strokeOpacity="0.3" strokeWidth="1.6" />
      <circle cx="16" cy="16" r="6" fill="none" stroke="#ffffff" strokeOpacity="0.5" strokeWidth="1.6" />
      <path d="M16 16 L16 5.5 A10.5 10.5 0 0 1 26 12.8 Z" fill="#38bdf8" fillOpacity="0.85" />
      <circle cx="16" cy="16" r="2.2" fill="#ffffff" />
      <circle cx="21.5" cy="10.5" r="1.5" fill="#a5f3fc" />
    </svg>
  );
}

export const IconoSol = ({ className }: Props) => (
  <Icono className={className}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Icono>
);

export const IconoLuna = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
  </Icono>
);

export const IconoBuscar = ({ className }: Props) => (
  <Icono className={className}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </Icono>
);
