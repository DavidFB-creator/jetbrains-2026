import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { attemptLimiter, PROFESOR_COOKIE, validSession } from "@/lib/profesor/acceso";
import { POST as entrar } from "./entrar/route";
import { POST as salir } from "./salir/route";

beforeEach(() => {
  vi.stubEnv("PROFESOR_CODIGO", "424242");
  attemptLimiter.resetAll();
});
afterEach(() => {
  vi.unstubAllEnvs();
});

let ip = 0;
const from = () => `10.0.0.${++ip}`; // a different x-forwarded-for each time: it must not matter (R1-2)
const post = (body: unknown, address: string) =>
  entrar(
    new Request("http://localhost/api/profesor/entrar", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": address },
      body: JSON.stringify(body),
    }),
  );

describe("POST /api/profesor/entrar", () => {
  it("con el código bueno: { ok: true } y la cookie httpOnly, SameSite=Lax, 12 h, firmada", async () => {
    const res = await post({ codigo: "424242" }, from());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const cookie = res.headers.get("set-cookie")!;
    expect(cookie).toMatch(new RegExp(`^${PROFESOR_COOKIE}=`));
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain(`Max-Age=${12 * 60 * 60}`);
    const token = cookie.split(";")[0].split("=")[1];
    expect(validSession(token, "424242", Date.now())).toBe(true);
  });

  it("con un código malo: 401 sin cookie; sin código: 400", async () => {
    const wrong = await post({ codigo: "111111" }, from());
    expect(wrong.status).toBe(401);
    expect(wrong.headers.get("set-cookie")).toBeNull();
    expect((await post({}, from())).status).toBe(400);
  });

  it("6 códigos malos seguidos: el 6.º ya da 429, aunque sea el bueno", async () => {
    const address = from();
    for (let i = 0; i < 5; i++) expect((await post({ codigo: `00000${i}` }, address)).status).toBe(401);
    const blocked = await post({ codigo: "424242" }, address);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await blocked.json()).error).toMatch(/Demasiados intentos/);
    expect((await post({ codigo: "424242" }, from())).status, "cambiar x-forwarded-for no salta el límite (R1-2)").toBe(429);
  });

  it("R1-2: 8 códigos malos, cada uno con una x-forwarded-for distinta, también acaban en 429", async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) statuses.push((await post({ codigo: `11111${i}` }, from())).status);
    expect(statuses).toEqual([401, 401, 401, 401, 401, 429, 429, 429]);
  });
});

describe("POST /api/profesor/salir", () => {
  it("borra la cookie", async () => {
    const res = await salir();
    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toMatch(new RegExp(`^${PROFESOR_COOKIE}=; .*Max-Age=0`));
  });
});
