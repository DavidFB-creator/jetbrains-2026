// Saves the teacher's whiteboard (#201): about 500 ms after the last change, so a stroke is
// one request and not one per point. One request at a time: what changes meanwhile goes in
// the next one. If it fails, it tries again every few seconds.
import { noteSession } from "@/components/profesor/sesion";
import { MAX_BYTES, type WhiteboardBody } from "./trazos";

export const ESPERA_MS = 500;
export const REINTENTO_MS = 3000;
const URL = "/api/clase/pizarra";

/**
 * - guardado: the server has the last change.
 * - guardando: there is a change on its way, or about to leave.
 * - error: it could not save; it is trying again.
 * - llena: more than 500 KB; it does not try until something is deleted.
 * - sesion: the teacher's session expired (401).
 */
export type Guardado = "guardado" | "guardando" | "error" | "llena" | "sesion";

export function crearGuardador(onEstado: (estado: Guardado) => void, fetcher: typeof fetch = (...args) => fetch(...args)) {
  let latest: WhiteboardBody | null = null;
  let pending = false;
  let inFlight = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function schedule(ms: number) {
    clearTimeout(timer);
    timer = setTimeout(() => void send(), ms);
  }

  async function send() {
    if (inFlight || !pending || !latest) return;
    const body = JSON.stringify(latest);
    if (body.length > MAX_BYTES) {
      pending = false;
      onEstado("llena");
      return;
    }
    inFlight = true;
    pending = false;
    onEstado("guardando");
    let status = 0;
    try {
      const res = await fetcher(URL, { method: "PUT", headers: { "content-type": "application/json" }, body });
      noteSession(res);
      status = res.status;
    } catch {
      // No answer (server stopped, network): as an error, tried again below.
    }
    inFlight = false;
    if (status === 401) return onEstado("sesion"); // a new change tries again
    if (status === 413) return onEstado("llena");
    if (status < 200 || status >= 300) {
      pending = true;
      onEstado("error");
      return schedule(REINTENTO_MS);
    }
    if (pending) schedule(0);
    else onEstado("guardado");
  }

  return {
    /** Something changed. `ahora`: without waiting (for example, sharing on or off). */
    cambiar(body: WhiteboardBody, ahora = false) {
      latest = body;
      pending = true;
      onEstado("guardando");
      if (!inFlight) schedule(ahora ? 0 : ESPERA_MS);
    },
    /** Leaving the page: sends what is left right away, with keepalive when it is small enough. */
    vaciar() {
      clearTimeout(timer);
      // Even with a request on its way: that one is older, and the last change must not be lost.
      if (!pending || !latest) return;
      const body = JSON.stringify(latest);
      if (body.length > MAX_BYTES) return;
      pending = false;
      void fetcher(URL, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body,
        keepalive: body.length < 60_000, // browsers cap keepalive bodies at 64 KB
      }).catch(() => {});
    },
  };
}
