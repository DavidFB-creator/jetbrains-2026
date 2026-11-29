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

/** A message to the teacher: an envelope (from components/familia/iconos.tsx, #286). */
export const IconoSobre = ({ className }: Props) => (
  <Icono className={className}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3.5 6.5L12 13l8.5-6.5" />
  </Icono>
);

/** Close: a cross. */
export const IconoCerrar = ({ className }: Props) => (
  <Icono className={className}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icono>
);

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
/**
 * The Python logo (#289), in its two colours, on the editor tab: the program is a Python file. The
 * Python Software Foundation allows its use to refer to the language. Decorative (aria-hidden).
 */
export const IconoPython = ({ className }: Props) => (
  <svg aria-hidden viewBox="0 0 24 24" fillRule="evenodd" className={className}>
    <path fill="#3776AB" d="M14.25.18l.9.2.73.26.59.3.45.32.34.34.25.34.16.33.1.3.04.26.02.2-.01.13V8.5l-.05.63-.13.55-.21.46-.26.38-.3.31-.33.25-.35.19-.35.14-.33.1-.3.07-.26.04-.21.02H8.77l-.69.05-.59.14-.5.22-.41.27-.33.32-.27.35-.2.36-.15.37-.1.35-.07.32-.04.27-.02.21v3.06H3.17l-.21-.03-.28-.07-.32-.12-.35-.18-.36-.26-.36-.36-.35-.46-.32-.59-.28-.73-.21-.88-.14-1.05-.05-1.23.06-1.22.16-1.04.24-.87.32-.71.36-.57.4-.44.42-.33.42-.24.4-.16.36-.1.32-.05.24-.01h.16l.06.01h8.16v-.83H6.18l-.01-2.75-.02-.37.05-.34.11-.31.17-.28.25-.26.31-.23.38-.2.44-.18.51-.15.58-.12.64-.1.71-.06.77-.04.84-.02 1.27.05zM7.95 2.16l-.23.33-.08.41.08.41.23.34.33.22.41.09.41-.09.33-.22.23-.34.08-.41-.08-.41-.23-.33-.33-.22-.41-.09-.41.09z" />
    <path fill="#FFD43B" d="M21.04 6.11l.28.06.32.12.35.18.36.27.36.35.35.47.32.59.28.73.21.88.14 1.04.05 1.23-.06 1.23-.16 1.04-.24.86-.32.71-.36.57-.4.45-.42.33-.42.24-.4.16-.36.09-.32.05-.24.02-.16-.01h-8.22v.82h5.84l.01 2.76.02.36-.05.34-.11.31-.17.29-.25.25-.31.24-.38.2-.44.17-.51.15-.58.13-.64.09-.71.07-.77.04-.84.01-1.27-.04-1.07-.14-.9-.2-.73-.25-.59-.3-.45-.33-.34-.34-.25-.34-.16-.33-.1-.3-.04-.25-.02-.2.01-.13v-5.34l.05-.64.13-.54.21-.46.26-.38.3-.32.33-.24.35-.2.35-.14.33-.1.3-.06.26-.04.21-.02.13-.01h5.84l.69-.05.59-.14.5-.21.41-.28.33-.32.27-.35.2-.36.15-.36.1-.35.07-.32.04-.28.02-.21V6.07h2.09l.14.01zM14.57 20.36l-.23.33-.08.41.08.41.23.33.33.23.41.08.41-.08.33-.23.23-.33.08-.41-.08-.41-.23-.33-.33-.23-.41-.08-.41.08z" />
  </svg>
);

export const IconoBuscar = ({ className }: Props) => (
  <Icono className={className}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </Icono>
);
