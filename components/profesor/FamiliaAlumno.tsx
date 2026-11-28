"use client";

import { useEffect, useId, useState } from "react";
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CODIGO, FOCO } from "@/components/ui/estilos";
import type { AccessUrl } from "@/lib/clase/acceso";
import { Boton } from "./Boton";
import { Qr, qrSvg } from "./Qr";
import { noteSession } from "./sesion";
import { absoluteUrl, apiError, familySheetHtml, familyStatus, type FamilyEntry } from "./tutorias";

export type Generated = { code: string; url: string };

/** Confirming something that can't be undone: red, white text (5.9:1). */
const BOTON_PELIGRO = `inline-flex items-center justify-center gap-2 rounded-lg bg-red-700 font-semibold text-white transition-colors hover:bg-red-800 aria-disabled:cursor-not-allowed aria-disabled:opacity-55 ${FOCO}`;

/**
 * «Familia» in the student's file (#199): make a link for the family, print it, revoke it.
 * The code lives only in this component's memory while the file is open: never in
 * localStorage nor in the panel's URL, and the API never shows it again.
 */
export function FamiliaAlumno({ student }: { student: { id: string; name: string } }) {
  const [entry, setEntry] = useState<FamilyEntry | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [generated, setGenerated] = useState<Generated | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/clase/familias", { cache: "no-store" })
      .then(async (res) => {
        noteSession(res);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { students: FamilyEntry[] };
        if (!cancelled) setEntry(data.students.find((s) => s.id === student.id));
      })
      .catch(() => !cancelled && setError("No se ha podido cargar si tiene enlace."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [student.id, round]);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/clase/familias/${student.id}`, { method: "POST" });
      noteSession(res);
      if (!res.ok) {
        setError(await apiError(res, "No se ha podido crear el enlace."));
        return;
      }
      const { code, url } = (await res.json()) as Generated;
      setGenerated({ code, url: absoluteUrl(url, await classAddress()) });
      setRound((n) => n + 1);
    } catch {
      setError("No hay conexión con el servidor. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/clase/familias/${student.id}`, { method: "DELETE" });
      noteSession(res);
      if (!res.ok) {
        setError(await apiError(res, "No se ha podido revocar el enlace."));
        return;
      }
      setGenerated(null);
      setConfirming(false);
      setRound((n) => n + 1);
    } catch {
      setError("No hay conexión con el servidor. Inténtalo otra vez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <FamiliaVista
      entry={entry}
      loading={loading}
      generated={generated}
      confirming={confirming}
      busy={busy}
      error={error}
      onGenerate={generate}
      onAskRevoke={() => setConfirming(true)}
      onCancelRevoke={() => setConfirming(false)}
      onRevoke={revoke}
      onPrint={() => generated && printSheet(familySheetHtml({ name: student.name, ...generated, qr: qrSvg(generated.url) }))}
    />
  );
}

/** The address the families' phones can reach: the class network's (as in «Cómo entran»), or this page's. */
async function classAddress(): Promise<string> {
  try {
    const res = await fetch("/api/clase/acceso", { cache: "no-store" });
    if (res.ok) {
      const { urls } = (await res.json()) as { urls: AccessUrl[] };
      const best = urls.find((u) => u.likely) ?? urls[0];
      if (best) return best.url;
    }
  } catch {
    // Without it, this page's address still works on this computer.
  }
  return window.location.origin;
}

/** Prints only the family's sheet, from a hidden frame: the panel stays as it is. */
function printSheet(html: string) {
  // The previous sheet's frame, if «afterprint» never came: at most one at a time.
  for (const old of document.querySelectorAll("iframe[data-hoja-familia]")) old.remove();
  const frame = document.createElement("iframe");
  frame.dataset.hojaFamilia = "";
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const win = frame.contentWindow;
  if (!win) return frame.remove();
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.addEventListener("afterprint", () => frame.remove());
  win.focus();
  win.print();
}

/** What the teacher sees. No requests here, so it can be tested on its own. */
export function FamiliaVista({
  entry,
  loading,
  generated,
  confirming,
  busy,
  error,
  onGenerate,
  onAskRevoke,
  onCancelRevoke,
  onRevoke,
  onPrint,
}: {
  entry: FamilyEntry | undefined;
  loading: boolean;
  generated: Generated | null;
  confirming: boolean;
  busy: boolean;
  error: string | null;
  onGenerate: () => void;
  onAskRevoke: () => void;
  onCancelRevoke: () => void;
  onRevoke: () => void;
  onPrint: () => void;
}) {
  const titleId = useId();
  const active = entry?.hasActiveCode ?? false;
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-3 rounded-xl bg-white p-5 ring-1 ring-zinc-300 dark:bg-[#1b1c20] dark:ring-white/10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id={titleId} className="text-2xl font-bold">
            Familia
          </h3>
          <p className="text-lg text-zinc-700 dark:text-zinc-300">{loading ? "Comprobando si tiene enlace…" : familyStatus(entry)}</p>
        </div>
        {!loading && !confirming && (
          <div className="flex flex-wrap gap-3">
            <Boton type="button" inactive={busy} onClick={onGenerate} className={`${BOTON_PRIMARIO} px-4 py-2 text-base`}>
              {active ? "Generar un enlace nuevo" : "Generar enlace para la familia"}
            </Boton>
            {active && (
              <Boton type="button" inactive={busy} onClick={onAskRevoke} className={`${BOTON_SECUNDARIO} px-4 py-2 text-base`}>
                Revocar
              </Boton>
            )}
          </div>
        )}
      </div>

      {active && !confirming && !generated && (
        <p className="text-base text-zinc-700 dark:text-zinc-300">Si haces uno nuevo, el anterior deja de funcionar.</p>
      )}

      {confirming && (
        <div role="alertdialog" aria-label="Revocar el enlace de la familia" className="flex flex-col gap-3 rounded-lg bg-amber-50 p-4 ring-1 ring-amber-300 dark:bg-amber-400/10 dark:ring-amber-400/40">
          <p className="text-lg font-semibold">¿Revocar el enlace? La familia ya no podrá entrar, ni con el código ni desde donde ya había entrado.</p>
          <div className="flex flex-wrap gap-3">
            <Boton type="button" inactive={busy} onClick={onRevoke} className={`${BOTON_PELIGRO} px-4 py-2 text-base`}>
              Sí, revocar
            </Boton>
            <button type="button" onClick={onCancelRevoke} className={`${BOTON_SECUNDARIO} px-4 py-2 text-base`}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {generated && (
        <div className="flex flex-col gap-4 rounded-lg bg-sky-50 p-4 ring-1 ring-sky-300 dark:bg-sky-400/10 dark:ring-sky-400/40">
          <p role="status" className="text-lg font-semibold text-sky-950 dark:text-sky-100">
            Solo se ve ahora: dáselo a la familia.
          </p>
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
            <Qr url={generated.url} className="w-44" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-base text-zinc-700 dark:text-zinc-300">Código</p>
              <p className={`${CODIGO} text-3xl font-bold tracking-widest`}>{generated.code}</p>
              <p className="text-base text-zinc-700 dark:text-zinc-300">Dirección</p>
              <p className={`${CODIGO} text-base break-all`}>{generated.url}</p>
            </div>
          </div>
          <div>
            <button type="button" onClick={onPrint} className={`${BOTON_SECUNDARIO} px-4 py-2 text-base`}>
              Imprimir la hoja para la familia
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-base text-red-700 dark:text-red-300">
          {error}
        </p>
      )}
    </section>
  );
}
