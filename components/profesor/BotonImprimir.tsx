"use client";

/** Opens the browser's print dialog (also «Guardar como PDF»). */
export function BotonImprimir() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-md bg-sky-700 px-4 py-2 text-lg font-semibold text-white hover:bg-sky-800"
    >
      Imprimir o guardar como PDF
    </button>
  );
}
