"use client";

import { useRouter } from "next/navigation";
import { Fragment, useTransition } from "react";
import { guardarIdioma, useIdioma } from "@/lib/i18n/cliente";
import { IDIOMAS, LANG_HTML, NOMBRE_IDIOMA, type Idioma } from "@/lib/i18n/idiomas";
import { FOCO } from "./estilos";

/**
 * «CA · ES · EN» (#265), small, in the title bar of every screen. Saves the choice in the
 * `idioma` cookie and re-renders the page in place: the session and what is on screen stay.
 */
export function SelectorIdioma({ className = "" }: { className?: string }) {
  const { idioma, t } = useIdioma();
  const router = useRouter();
  const [cambiando, startTransition] = useTransition();

  function elegir(nuevo: Idioma) {
    if (nuevo === idioma) return;
    guardarIdioma(nuevo);
    startTransition(() => router.refresh());
  }

  return (
    <div role="group" aria-label={t("comun.idioma.grupo")} aria-busy={cambiando || undefined} className={`flex shrink-0 items-center text-xs font-semibold ${className}`}>
      {IDIOMAS.map((i, n) => (
        <Fragment key={i}>
          {n > 0 && (
            <span aria-hidden className="text-zinc-500">
              ·
            </span>
          )}
          <button
            type="button"
            lang={LANG_HTML[i]}
            aria-label={NOMBRE_IDIOMA[i]}
            aria-pressed={i === idioma}
            onClick={() => elegir(i)}
            className={`grid min-h-6 min-w-7 place-items-center rounded px-1 text-zinc-600 hover:text-zinc-950 aria-pressed:text-sky-800 aria-pressed:underline aria-pressed:decoration-2 aria-pressed:underline-offset-4 ${FOCO}`}
          >
            {i.toUpperCase()}
          </button>
        </Fragment>
      ))}
    </div>
  );
}
