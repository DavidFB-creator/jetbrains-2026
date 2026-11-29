"use client";

import { FOCO } from "@/components/ui/estilos";
import { docsPython } from "@/lib/exercises/docs-python";
import { useIdioma } from "@/lib/i18n/cliente";

/**
 * Under the statement: links to the official Python documentation for what the code uses
 * (range(), for, if…), in the student's language when there is a translation. A place to look
 * things up at the source, without the Tutor and without giving the answer away.
 */
export function DocsPython({ codigo }: { codigo: string }) {
  const { idioma, t } = useIdioma();
  const docs = docsPython(codigo, idioma);
  if (docs.length === 0) return null;
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-zinc-600">
      <span>{t("alumno.ejercicio.docs")}</span>
      {docs.map((doc) => (
        <a
          key={doc.etiqueta}
          href={doc.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`rounded font-(family-name:--font-codigo) font-medium text-sky-800 underline underline-offset-4 hover:text-sky-950 ${FOCO}`}
        >
          {doc.etiqueta}
          <span className="sr-only"> ({t("alumno.ejercicio.docsNueva")})</span>
        </a>
      ))}
    </p>
  );
}
