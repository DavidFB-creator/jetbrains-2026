"use client";

import { useEffect, useRef, useState } from "react";
import { Kodee } from "@/components/ui/kodee";
import { renderSVG } from "uqr";
import type { AccessUrl } from "@/lib/clase/acceso";
import { usePolling } from "./use-polling";

/** The network rarely changes during a class: asking every 30 s is enough. */
const REFRESH_ACCESS_MS = 30_000;

/** «Cómo entran los alumnos» (#117): a button in the panel header and the dialog it opens. */
export function ComoEntran() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full bg-white px-4 py-2 text-lg font-semibold text-sky-900 ring-2 ring-sky-700 hover:bg-sky-50 dark:bg-[#1b1c20] dark:text-sky-200 dark:ring-sky-400 dark:hover:bg-sky-400/10"
      >
        Cómo entran los alumnos
      </button>
      {open && <AccessDialog onClose={() => setOpen(false)} />}
    </>
  );
}

function AccessDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const status = usePolling<{ urls: AccessUrl[] }>("/api/clase/acceso", REFRESH_ACCESS_MS);
  // The address the teacher picked; by default the most likely one.
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const urls = status.kind === "ready" ? status.data.urls : [];
  const current = urls.find((u) => u.url === picked) ?? urls[0];

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby="acceso-titulo"
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="m-auto w-full max-w-4xl rounded-2xl bg-white p-0 text-zinc-950 shadow-2xl backdrop:bg-zinc-950/60 dark:bg-[#1b1c20] dark:text-zinc-50"
    >
      <div className="flex flex-col gap-6 p-8">
        <header className="flex items-start justify-between gap-4">
          <Kodee pose="sosteniendo" size="sm" />
          <div className="flex-1">
            <h2 id="acceso-titulo" className="text-3xl font-bold tracking-tight">
              Cómo entran los alumnos
            </h2>
            <p className="mt-1 text-lg text-zinc-700 dark:text-zinc-300">
              Desde cualquier equipo o móvil conectado a la misma red que este ordenador.
            </p>
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="rounded-md bg-white px-4 py-2 text-lg font-semibold text-zinc-900 ring-1 ring-zinc-400 hover:bg-zinc-100 dark:bg-[#1b1c20] dark:text-zinc-100 dark:ring-white/20 dark:hover:bg-white/[0.06]"
          >
            Cerrar <span className="text-zinc-500 dark:text-zinc-400">(Esc)</span>
          </button>
        </header>

        {status.kind === "loading" ? (
          <p className="text-xl text-zinc-700 dark:text-zinc-300" role="status">
            {status.failed ? "No se puede conectar con el servidor. Reintentando…" : "Buscando la dirección de la red…"}
          </p>
        ) : !current ? (
          <div className="rounded-xl border-2 border-dashed border-zinc-400 p-6 dark:border-white/20">
            <p className="text-2xl font-bold">No hay red local: los alumnos no podrán entrar desde otros equipos</p>
            <p className="mt-2 text-lg text-zinc-700 dark:text-zinc-300">
              Este ordenador no tiene ninguna dirección en una red. En cuanto se conecte a la wifi o a un cable de la
              clase, la dirección aparecerá aquí sola.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
              <Qr url={current.url} />
              <div className="flex min-w-0 flex-col gap-2">
                <p className="text-lg text-zinc-700 dark:text-zinc-300">Dirección para los alumnos</p>
                <p className="font-(family-name:--font-codigo) [font-variant-ligatures:none] text-3xl font-bold break-all sm:text-4xl xl:text-5xl">{current.url}</p>
                <p className="text-lg text-zinc-700 dark:text-zinc-300">
                  O con la cámara del móvil, el código QR. Lleva a la misma dirección.
                </p>
              </div>
            </div>
            {urls.length > 1 && <OtherAddresses urls={urls} current={current} onPick={setPicked} />}
          </>
        )}
      </div>
    </dialog>
  );
}

/** The QR, drawn in the browser as an SVG (only squares: no text from outside). */
function Qr({ url }: { url: string }) {
  const svg = renderSVG(url, { border: 2, pixelSize: 8, whiteColor: "#ffffff", blackColor: "#000000" });
  return (
    <div
      role="img"
      aria-label={`Código QR de ${url}`}
      className="w-64 shrink-0 rounded-lg ring-1 ring-zinc-300 [&>svg]:h-auto [&>svg]:w-full dark:ring-white/10"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

function OtherAddresses({
  urls,
  current,
  onPick,
}: {
  urls: AccessUrl[];
  current: AccessUrl;
  onPick: (url: string) => void;
}) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-2 border-t border-zinc-200 pt-4 dark:border-white/[0.07]">
      <legend className="pt-4 text-lg font-semibold">
        Este ordenador tiene varias redes. La primera suele ser la de la clase.
      </legend>
      {urls.map((u) => (
        <label key={u.url} className="flex cursor-pointer flex-wrap items-center gap-x-3 text-lg">
          <input
            type="radio"
            name="direccion-alumnos"
            checked={u.url === current.url}
            onChange={() => onPick(u.url)}
            className="h-5 w-5 accent-sky-700"
          />
          <span className="min-w-0 font-(family-name:--font-codigo) [font-variant-ligatures:none] font-semibold break-all">{u.url}</span>
          <span className="text-zinc-700 dark:text-zinc-300">
            · {u.name}
            {!u.likely && " (VPN o adaptador virtual: desde otros equipos no suele funcionar)"}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
