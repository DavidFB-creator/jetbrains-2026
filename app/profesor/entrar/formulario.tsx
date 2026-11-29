"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Boton } from "@/components/profesor/Boton";
import { Kodee } from "@/components/ui/kodee";
import { useT } from "@/lib/i18n/cliente";
import { piezas } from "@/lib/i18n/piezas";
import type { T } from "@/lib/i18n/tipos";

/** A made-up origin to resolve against: only "is it still this origin?" matters. */
const HERE = "http://radar.invalid";

/**
 * Only a teacher page of this app: never send the teacher to another site after entering.
 * The path is resolved the way the browser will resolve it (it drops tabs and line breaks,
 * and reads «\» as «/»), so «/\t/evil.com» or «/\evil.com» end up on another origin and
 * are refused. What is returned is the resolved path, not the raw text.
 */
export function nextPath(next: string | null): string {
  if (!next?.startsWith("/")) return "/profesor";
  let url: URL;
  try {
    url = new URL(next, HERE);
  } catch {
    return "/profesor";
  }
  if (url.origin !== HERE) return "/profesor";
  if (url.pathname !== "/profesor" && !url.pathname.startsWith("/profesor/")) return "/profesor";
  return `${url.pathname}${url.search}${url.hash}`;
}

/** Where the teacher goes after entering, in words («al resumen de la clase»). */
export function describePath(path: string, t: T): string {
  const pathname = path.split(/[?#]/)[0];
  if (pathname === "/profesor" || pathname === "/profesor/") return t("profesor.entrar.destinoPanel");
  if (pathname === "/profesor/resumen") return t("profesor.entrar.destinoResumen");
  return t("profesor.entrar.destinoOtro", { ruta: path });
}

const ERROR_ID = "codigo-error";
const HINT_ID = "codigo-ayuda";

/**
 * «Código de profesor» (#159, polished in #161). Big enough to be projected. A wrong code
 * or too many attempts give a message in the chosen language, read out (role="alert"), and the focus
 * goes back to the field with its text selected, ready to type again.
 */
export function FormularioEntrar() {
  const t = useT();
  const next = nextPath(useSearchParams().get("siguiente"));
  const [codigo, setCodigo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  // 429: someone tried wrong codes (#197). Only for Kodee: the message already says it.
  const [bloqueado, setBloqueado] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function fail(message: string) {
    setError(message);
    inputRef.current?.focus();
    inputRef.current?.select();
  }

  async function entrar(event: FormEvent) {
    event.preventDefault();
    if (!codigo.trim()) {
      fail(t("profesor.entrar.vacio"));
      return;
    }
    setEnviando(true);
    setError(null);
    setBloqueado(false);
    try {
      const res = await fetch("/api/profesor/entrar", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ codigo }),
      });
      if (res.ok) {
        // A full load: the page asked for is drawn again with the cookie.
        window.location.assign(next);
        return;
      }
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      setBloqueado(res.status === 429);
      fail(body?.error ?? t("profesor.entrar.fallo"));
    } catch {
      fail(t("profesor.entrar.sinConexion"));
    }
    setEnviando(false);
  }

  return (
    <form onSubmit={entrar} noValidate className="flex w-full flex-col gap-4">
      <label htmlFor="codigo" className="text-2xl font-semibold">
        {t("profesor.entrar.codigo")}
      </label>
      <input
        ref={inputRef}
        id="codigo"
        name="codigo"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        autoFocus
        maxLength={32}
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
        aria-invalid={error !== null || undefined}
        aria-describedby={error ? `${ERROR_ID} ${HINT_ID}` : HINT_ID}
        className="w-full rounded-lg bg-white px-4 py-3 text-center font-(family-name:--font-codigo) text-4xl font-bold tracking-[0.3em] text-zinc-950 ring-2 ring-zinc-400 focus:outline-none focus:ring-4 focus:ring-sky-700 aria-invalid:ring-red-700"
      />
      <p id={HINT_ID} className="text-lg text-zinc-700">
        {piezas(t("profesor.entrar.ayuda"), {
          comando: <code className="font-(family-name:--font-codigo)">npm run demo:preparar</code>,
          variable: <code className="font-(family-name:--font-codigo)">PROFESOR_CODIGO</code>,
          fichero: <code className="font-(family-name:--font-codigo)">.env.local</code>,
        })}
      </p>
      {error && bloqueado && <Kodee pose="enfadado" size="sm" className="self-center" />}
      {error && (
        <p id={ERROR_ID} role="alert" className="rounded-md bg-red-50 p-3 text-lg font-medium text-red-800 ring-1 ring-red-300">
          {error}
        </p>
      )}
      <Boton
        type="submit"
        inactive={enviando}
        className="rounded-lg bg-sky-800 px-6 py-3 text-2xl font-semibold text-white hover:bg-sky-900 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-700 focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
      >
        {enviando ? t("profesor.entrar.entrando") : t("profesor.entrar.boton")}
      </Boton>
      <p className="text-lg text-zinc-700">
        {piezas(t("profesor.entrar.despues"), { destino: <span className="font-semibold text-zinc-950">{describePath(next, t)}</span> })}
      </p>
    </form>
  );
}
