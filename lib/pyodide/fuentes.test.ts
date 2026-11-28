import { afterEach, describe, expect, it, vi } from "vitest";
import { CDN_TIMEOUT_MS, LOCAL_TIMEOUT_MS, loadFirstAvailable, pyodideSources, type PyodideSource } from "./fuentes";
import { PYODIDE_INDEX_URL } from "./protocol";

afterEach(() => {
  vi.useRealTimers();
});

describe("pyodideSources", () => {
  it("primero la copia de la propia app, en su origen; después el CDN", () => {
    expect(pyodideSources("http://192.168.1.20:3000")).toEqual([
      { name: "local", indexURL: "http://192.168.1.20:3000/pyodide/v0.29.5/full/", timeoutMs: LOCAL_TIMEOUT_MS },
      { name: "cdn", indexURL: PYODIDE_INDEX_URL, timeoutMs: CDN_TIMEOUT_MS },
    ]);
  });
});

describe("loadFirstAvailable", () => {
  const sources = pyodideSources("http://localhost:3000");

  it("con la copia local, ni toca el CDN", async () => {
    const loadFrom = vi.fn(async (s: PyodideSource) => `pyodide de ${s.name}`);
    const { value, source } = await loadFirstAvailable(sources, loadFrom);
    expect(value).toBe("pyodide de local");
    expect(source.name).toBe("local");
    expect(loadFrom).toHaveBeenCalledTimes(1);
  });

  it("sin copia local (importScripts falla de forma síncrona), usa el CDN como antes", async () => {
    const loadFrom = vi.fn((s: PyodideSource) => {
      if (s.name === "local") throw new Error("Failed to execute 'importScripts': 404");
      return Promise.resolve("pyodide del CDN");
    });
    await expect(loadFirstAvailable(sources, loadFrom)).resolves.toMatchObject({ value: "pyodide del CDN", source: { name: "cdn" } });
  });

  it("si la copia local se cuelga, no se queda esperando: a su tiempo límite pasa al CDN", async () => {
    vi.useFakeTimers();
    const loadFrom = (s: PyodideSource) => (s.name === "local" ? new Promise<string>(() => {}) : Promise.resolve("pyodide del CDN"));
    const result = loadFirstAvailable(sources, loadFrom);
    await vi.advanceTimersByTimeAsync(LOCAL_TIMEOUT_MS);
    await expect(result).resolves.toMatchObject({ source: { name: "cdn" } });
  });

  it("si no carga ninguna, un mensaje corto y claro para el alumno; el detalle, en la consola", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const importError = (url: string) =>
      new Error(`Failed to execute 'importScripts' on 'WorkerGlobalScope': The script at '${url}pyodide.js' failed to load.`);
    const loadFrom = async (s: PyodideSource): Promise<string> => {
      throw importError(s.indexURL);
    };
    await expect(loadFirstAvailable(sources, loadFrom)).rejects.toThrow(
      "no ha cargado ni desde esta app (no se encuentra) ni desde internet (jsDelivr) (no se encuentra). Comprueba la conexión o avisa al profesor.",
    );
    expect(warn).toHaveBeenCalledTimes(2);
    expect(String(warn.mock.calls[0][1])).toContain("importScripts");
    warn.mockRestore();
  });

  it("un tiempo límite agotado se dice tal cual", async () => {
    vi.useFakeTimers();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const result = loadFirstAvailable(sources, () => new Promise<string>(() => {}));
    const check = expect(result).rejects.toThrow("desde esta app (no ha terminado en 20 s) ni desde internet (jsDelivr) (no ha terminado en 90 s)");
    await vi.advanceTimersByTimeAsync(LOCAL_TIMEOUT_MS + CDN_TIMEOUT_MS);
    await check;
    vi.restoreAllMocks();
  });
});
