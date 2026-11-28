import { afterEach, describe, expect, it, vi } from "vitest";
import { errorReport, runScript, UserError } from "./errores";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("errorReport", () => {
  it("un error esperado (UserError) sale solo con su mensaje, sin traza", () => {
    const text = errorReport(new UserError("El puerto 3000 está ocupado. No he tocado nada."));
    expect(text).toBe("✘ El puerto 3000 está ocupado. No he tocado nada.");
    expect(text).not.toMatch(/\bat /);
  });

  it("un error inesperado sale con el mensaje y la traza", () => {
    const text = errorReport(new TypeError("Cannot read properties of undefined (reading 'students')"));
    expect(text.split("\n")[0]).toBe("✘ Error inesperado: Cannot read properties of undefined (reading 'students')");
    expect(text).toContain("Es un fallo del script");
    expect(text).toMatch(/\n\s+at /);
  });

  it("algo que no es un Error también se dice", () => {
    expect(errorReport("se rompió")).toBe("✘ Error inesperado: se rompió");
  });

  it("UserError sigue siendo un Error, con su nombre", () => {
    const error = new UserError("x");
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("UserError");
  });
});

describe("runScript", () => {
  const capture = () => {
    const exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
    const printed: string[] = [];
    vi.spyOn(console, "error").mockImplementation((...args) => void printed.push(args.join(" ")));
    return { exit, printed };
  };
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  it("con un UserError (también lanzado de forma síncrona): el mensaje y exit 1", async () => {
    const { exit, printed } = capture();
    runScript(() => {
      throw new UserError("--nueva solo vale con --clase");
    });
    await tick();
    expect(printed).toEqual(["✘ --nueva solo vale con --clase"]);
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("con un error inesperado en un main async: el mensaje con la traza y exit 1", async () => {
    const { exit, printed } = capture();
    runScript(async () => {
      throw new Error("bug");
    });
    await tick();
    expect(printed[0]).toMatch(/^✘ Error inesperado: bug\n.*\n\s+at /);
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("si main acaba bien, no imprime nada ni sale", async () => {
    const { exit, printed } = capture();
    runScript(async () => undefined);
    await tick();
    expect(printed).toEqual([]);
    expect(exit).not.toHaveBeenCalled();
  });
});
