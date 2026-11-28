import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AttemptLimiter,
  clientKey,
  generateCode,
  isProfesor,
  PROFESOR_COOKIE,
  PROFESOR_HEADER,
  profesorCode,
  sameSecret,
  SESSION_MS,
  sessionToken,
  validSession,
} from "./acceso";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const request = (headers: Record<string, string> = {}, cookie?: string) => ({
  headers: new Headers(headers),
  cookies: { get: (name: string) => (name === PROFESOR_COOKIE && cookie ? { value: cookie } : undefined) },
});

describe("código de profesor", () => {
  it("generateCode: 6 cifras, también con ceros delante", () => {
    for (let i = 0; i < 200; i++) expect(generateCode()).toMatch(/^\d{6}$/);
  });

  it("PROFESOR_CODIGO manda; sin él, se genera uno y es el mismo durante todo el proceso (y sale en el log)", () => {
    vi.stubEnv("PROFESOR_CODIGO", " 424242 ");
    expect(profesorCode()).toBe("424242");
    vi.stubEnv("PROFESOR_CODIGO", "");
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    const generated = profesorCode();
    expect(generated).toMatch(/^\d{6}$/);
    expect(profesorCode()).toBe(generated);
    expect(log.mock.calls.flat().join(" ")).toContain(`Código de profesor: ${generated}`);
  });

  it("sameSecret compara sin fugas por la longitud", () => {
    expect(sameSecret("123456", "123456")).toBe(true);
    expect(sameSecret("123456", "123457")).toBe(false);
    expect(sameSecret("123456", "1234567")).toBe(false);
  });
});

describe("cookie firmada", () => {
  const now = 1_800_000_000_000;

  it("vale 12 h con el código con el que se firmó", () => {
    const token = sessionToken("424242", now);
    expect(validSession(token, "424242", now)).toBe(true);
    expect(validSession(token, "424242", now + SESSION_MS - 1)).toBe(true);
    expect(validSession(token, "424242", now + SESSION_MS), "caducada a las 12 h").toBe(false);
  });

  it("no vale con otro código, retocada ni inventada", () => {
    const token = sessionToken("424242", now);
    const [expires, signature] = token.split(".");
    expect(validSession(token, "111111", now), "otro código (por ejemplo, tras reiniciar el servidor)").toBe(false);
    expect(validSession(`${Number(expires) + SESSION_MS}.${signature}`, "424242", now), "alargar la caducidad").toBe(false);
    for (const forged of [undefined, "", "abc", `${expires}`, `${expires}.`, `${token}.extra`]) {
      expect(validSession(forged, "424242", now), String(forged)).toBe(false);
    }
  });
});

describe("isProfesor", () => {
  it("con la cabecera de los scripts o con la cookie, sí; sin nada o con un código malo, no", () => {
    vi.stubEnv("PROFESOR_CODIGO", "424242");
    const now = Date.now();
    expect(isProfesor(request({ [PROFESOR_HEADER]: "424242" }), now)).toBe(true);
    expect(isProfesor(request({}, sessionToken("424242", now)), now)).toBe(true);
    expect(isProfesor(request(), now)).toBe(false);
    expect(isProfesor(request({ [PROFESOR_HEADER]: "000000" }), now)).toBe(false);
    expect(isProfesor(request({}, sessionToken("000000", now)), now)).toBe(false);
  });
});

describe("límite de intentos", () => {
  it("5 fallos por minuto: el 6.º intento espera, y al pasar el minuto se puede volver a probar", () => {
    const limiter = new AttemptLimiter(5, 60_000);
    const t = 1_000_000;
    for (let i = 0; i < 5; i++) {
      expect(limiter.retryAfter("ip", t + i)).toBe(0);
      limiter.fail("ip", t + i);
    }
    expect(limiter.retryAfter("ip", t + 10)).toBe(60);
    expect(limiter.retryAfter("otra-ip", t + 10), "cada dirección lleva su cuenta").toBe(0);
    expect(limiter.retryAfter("ip", t + 60_000 + 5)).toBe(0);
  });

  it("un acierto limpia los fallos de esa dirección", () => {
    const limiter = new AttemptLimiter(2, 60_000);
    limiter.fail("ip", 0);
    limiter.fail("ip", 1);
    expect(limiter.retryAfter("ip", 2)).toBeGreaterThan(0);
    limiter.reset("ip");
    expect(limiter.retryAfter("ip", 3)).toBe(0);
  });

  it("clientKey: la primera dirección de x-forwarded-for", () => {
    expect(clientKey(new Headers({ "x-forwarded-for": "192.168.1.20, 10.0.0.1" }))).toBe("192.168.1.20");
    expect(clientKey(new Headers({ "x-real-ip": "10.0.0.7" }))).toBe("10.0.0.7");
    expect(clientKey(new Headers())).toBe("desconocida");
  });
});
