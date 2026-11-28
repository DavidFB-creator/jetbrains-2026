import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sessionExpired } from "@/components/profesor/sesion";
import { crearGuardador, ESPERA_MS, REINTENTO_MS, type Guardado } from "./guardar";
import { historia, historiaInicial, PASOS } from "./historia";
import { MAX_BYTES, type Stroke } from "./trazos";

const trazo = (x: number): Stroke => ({ tool: "pen", color: "azul", size: 1, points: [x, 10, x + 50, 60] });

describe("deshacer y rehacer (#201)", () => {
  it("deshace y rehace trazos en orden; un trazo nuevo borra lo que se podía rehacer", () => {
    let h = historiaInicial([]);
    h = historia(h, { type: "trazo", stroke: trazo(1) });
    h = historia(h, { type: "trazo", stroke: trazo(2) });
    h = historia(h, { type: "deshacer" });
    expect(h.strokes).toEqual([trazo(1)]);
    h = historia(h, { type: "rehacer" });
    expect(h.strokes).toEqual([trazo(1), trazo(2)]);
    h = historia(h, { type: "deshacer" });
    h = historia(h, { type: "trazo", stroke: trazo(3) });
    expect(h.strokes).toEqual([trazo(1), trazo(3)]);
    expect(historia(h, { type: "rehacer" })).toBe(h);
  });

  it("«Borrar todo» se puede deshacer", () => {
    let h = historiaInicial([trazo(1), trazo(2)]);
    h = historia(h, { type: "borrar" });
    expect(h.strokes).toEqual([]);
    h = historia(h, { type: "deshacer" });
    expect(h.strokes).toEqual([trazo(1), trazo(2)]);
  });

  it("sin nada que deshacer, o con la pizarra vacía, no cambia nada", () => {
    const h = historiaInicial([]);
    expect(historia(h, { type: "deshacer" })).toBe(h);
    expect(historia(h, { type: "borrar" })).toBe(h);
  });

  it(`recuerda ${PASOS} pasos como mucho`, () => {
    let h = historiaInicial([]);
    for (let i = 0; i < PASOS + 20; i++) h = historia(h, { type: "trazo", stroke: trazo(i) });
    expect(h.undo).toHaveLength(PASOS);
  });
});

describe("guardar la pizarra (#201)", () => {
  let estados: Guardado[];
  const respuesta = (status: number) => new Response("{}", { status });

  beforeEach(() => {
    vi.useFakeTimers();
    estados = [];
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("espera medio segundo desde el último cambio y manda un solo PUT con lo último", async () => {
    const fetcher = vi.fn(async () => respuesta(200));
    const g = crearGuardador((e) => estados.push(e), fetcher);
    g.cambiar({ strokes: [trazo(1)], shared: false });
    await vi.advanceTimersByTimeAsync(ESPERA_MS - 100);
    g.cambiar({ strokes: [trazo(1), trazo(2)], shared: false });
    await vi.advanceTimersByTimeAsync(ESPERA_MS - 100);
    expect(fetcher).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(100);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/clase/pizarra");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ strokes: [trazo(1), trazo(2)], shared: false });
    expect(estados.at(-1)).toBe("guardado");
  });

  it("compartir o dejar de compartir se guarda sin esperar", async () => {
    const fetcher = vi.fn(async () => respuesta(200));
    const g = crearGuardador((e) => estados.push(e), fetcher);
    g.cambiar({ strokes: [], shared: true }, true);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("si falla, lo dice y lo vuelve a intentar", async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new Error("sin red")).mockResolvedValueOnce(respuesta(200));
    const g = crearGuardador((e) => estados.push(e), fetcher);
    g.cambiar({ strokes: [trazo(1)], shared: true });
    await vi.advanceTimersByTimeAsync(ESPERA_MS);
    expect(estados.at(-1)).toBe("error");
    await vi.advanceTimersByTimeAsync(REINTENTO_MS);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(estados.at(-1)).toBe("guardado");
  });

  it("con la sesión caducada (401) lo dice y avisa al resto del panel, sin reintentar", async () => {
    const fetcher = vi.fn(async () => respuesta(401));
    const g = crearGuardador((e) => estados.push(e), fetcher);
    g.cambiar({ strokes: [trazo(1)], shared: true });
    await vi.advanceTimersByTimeAsync(ESPERA_MS + REINTENTO_MS * 2);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(estados.at(-1)).toBe("sesion");
    expect(sessionExpired()).toBe(true);
  });

  it("si pasa de 500 KB no lo manda y dice que está llena", async () => {
    const fetcher = vi.fn(async () => respuesta(200));
    const g = crearGuardador((e) => estados.push(e), fetcher);
    const enorme = { ...trazo(1), points: Array<number>(MAX_BYTES / 2).fill(100) };
    g.cambiar({ strokes: [enorme], shared: true });
    await vi.advanceTimersByTimeAsync(ESPERA_MS);
    expect(fetcher).not.toHaveBeenCalled();
    expect(estados.at(-1)).toBe("llena");
  });

  it("lo que cambia mientras se guarda va en el siguiente PUT", async () => {
    let terminar: (r: Response) => void = () => {};
    const fetcher = vi
      .fn()
      .mockImplementationOnce(() => new Promise<Response>((resolve) => (terminar = resolve)))
      .mockResolvedValue(respuesta(200));
    const g = crearGuardador((e) => estados.push(e), fetcher);
    g.cambiar({ strokes: [trazo(1)], shared: true });
    await vi.advanceTimersByTimeAsync(ESPERA_MS);
    g.cambiar({ strokes: [trazo(1), trazo(2)], shared: true });
    await vi.advanceTimersByTimeAsync(ESPERA_MS);
    expect(fetcher).toHaveBeenCalledTimes(1);
    terminar(respuesta(200));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(JSON.parse(String((fetcher.mock.calls[1] as [string, RequestInit])[1].body)).strokes).toHaveLength(2);
  });

  it("al salir de la página manda lo pendiente sin esperar", () => {
    const fetcher = vi.fn(async () => respuesta(200));
    const g = crearGuardador((e) => estados.push(e), fetcher);
    g.cambiar({ strokes: [trazo(1)], shared: true });
    g.vaciar();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect((fetcher.mock.calls[0] as unknown as [string, RequestInit])[1].keepalive).toBe(true);
  });
});
