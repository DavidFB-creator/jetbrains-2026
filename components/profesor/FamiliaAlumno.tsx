"use client";

import { useEffect, useId, useState } from "react";
import { BOTON_PELIGRO, BOTON_PRIMARIO, BOTON_SECUNDARIO, CODIGO, ISLA } from "@/components/ui/estilos";
import type { AccessUrl } from "@/lib/clase/acceso";
import { useIdioma } from "@/lib/i18n/cliente";
import { Boton } from "./Boton";
import { Qr, qrSvg } from "./Qr";
import { noteSession } from "./sesion";
import { absoluteUrl, apiError, familySheetHtml, familyStatus, type FamilyEntry } from "./tutorias";

export type Generated = { code: string; url: string };

/** Confirming something that can't be undone: red, white text (5.9:1). */

/**
 * «Familia» in the student's file (#199): make a link for the family, print it, revoke it.
 * The code lives only in this component's memory while the file is open: never in
 * localStorage nor in the panel's URL, and the API never shows it again.
 */
export function FamiliaAlumno({ student }: { student: { id: string; name: string } }) {
  const { idioma, t } = useIdioma();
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
      .catch(() => !cancelled && setError(t("profesor.tutorias.familia.falloCarga")))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [student.id, round, t]);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/clase/familias/${student.id}`, { method: "POST" });
      noteSession(res);
      if (!res.ok) {
        setError(await apiError(res, t("profesor.tutorias.familia.falloCrear")));
        return;
      }
      const { code, url } = (await res.json()) as Generated;
      setGenerated({ code, url: absoluteUrl(url, await classAddress()) });
      setRound((n) => n + 1);
    } catch {
      setError(t("profesor.comun.sinConexionOtraVez"));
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
        setError(await apiError(res, t("profesor.tutorias.familia.falloRevocar")));
        return;
      }
      setGenerated(null);
      setConfirming(false);
      setRound((n) => n + 1);
    } catch {
      setError(t("profesor.comun.sinConexionOtraVez"));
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
      onPrint={() => generated && printSheet(familySheetHtml({ name: student.name, ...generated, qr: qrSvg(generated.url), idioma }))}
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
  const { idioma, t } = useIdioma();
  const titleId = useId();
  const active = entry?.hasActiveCode ?? false;
  return (
    <section aria-labelledby={titleId} className={`flex flex-col gap-3 ${ISLA} p-5`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id={titleId} className="text-2xl font-bold">
            {t("profesor.tutorias.familia.titulo")}
          </h3>
          <p className="text-lg text-zinc-700">{loading ? t("profesor.tutorias.familia.comprobando") : familyStatus(entry, undefined, idioma)}</p>
        </div>
        {!loading && !confirming && (
          <div className="flex flex-wrap gap-3">
            <Boton type="button" inactive={busy} onClick={onGenerate} className={`${BOTON_PRIMARIO} px-3 py-1.5 text-base`}>
              {active ? t("profesor.tutorias.familia.nuevo") : t("profesor.tutorias.familia.generar")}
            </Boton>
            {active && (
              <Boton type="button" inactive={busy} onClick={onAskRevoke} className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}>
                {t("profesor.tutorias.familia.revocar")}
              </Boton>
            )}
          </div>
        )}
      </div>

      {active && !confirming && !generated && (
        <p className="text-base text-zinc-700">{t("profesor.tutorias.familia.aviso")}</p>
      )}

      {confirming && (
        <div role="alertdialog" aria-label={t("profesor.tutorias.familia.revocarAria")} className="flex flex-col gap-3 rounded-lg bg-amber-50 p-4 ring-1 ring-amber-300">
          <p className="text-lg font-semibold">{t("profesor.tutorias.familia.confirmar")}</p>
          <div className="flex flex-wrap gap-3">
            <Boton type="button" inactive={busy} onClick={onRevoke} className={`${BOTON_PELIGRO} px-3 py-1.5 text-base`}>
              {t("profesor.tutorias.familia.siRevocar")}
            </Boton>
            <button type="button" onClick={onCancelRevoke} className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}>
              {t("profesor.comun.cancelar")}
            </button>
          </div>
        </div>
      )}

      {generated && (
        <div className="flex flex-col gap-4 rounded-lg bg-sky-50 p-4 ring-1 ring-sky-300">
          <p role="status" className="text-lg font-semibold text-sky-950">
            {t("profesor.tutorias.familia.soloAhora")}
          </p>
          <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
            <Qr url={generated.url} className="w-44" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-base text-zinc-700">{t("profesor.tutorias.familia.codigo")}</p>
              <p className={`${CODIGO} text-3xl font-bold tracking-widest`}>{generated.code}</p>
              <p className="text-base text-zinc-700">{t("profesor.tutorias.familia.direccion")}</p>
              <p className={`${CODIGO} text-base break-all`}>{generated.url}</p>
            </div>
          </div>
          <div>
            <button type="button" onClick={onPrint} className={`${BOTON_SECUNDARIO} px-3 py-1.5 text-base`}>
              {t("profesor.tutorias.familia.imprimir")}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-base text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
