import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// lib/db opens the database when it is imported: use an in-memory one for the tests.
vi.stubEnv("DATABASE_URL", ":memory:");

const { db, dbClient, schema } = await import("@/lib/db");
const { POST } = await import("./route");

function post(body: string) {
  return POST(
    new Request("http://localhost/api/sesion", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: "idioma=es" },
      body,
    }),
  );
}

describe("POST /api/sesion", () => {
  beforeAll(async () => {
    const { pushSQLiteSchema } = await import("drizzle-kit/api");
    await (await pushSQLiteSchema(schema, db)).apply();
  });

  afterAll(() => {
    dbClient.close();
    vi.unstubAllEnvs();
  });

  it("creates the student and sets an httpOnly cookie", async () => {
    const response = await post(JSON.stringify({ name: "  Ana   García " }));
    expect(response.status).toBe(200);

    const { studentId } = (await response.json()) as { studentId: string };
    expect(studentId).toMatch(/^[0-9a-f-]{36}$/);

    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toContain(`studentId=${studentId}`);
    expect(cookie.toLowerCase()).toContain("httponly");
    expect(cookie).toContain("Path=/");

    const rows = await db.select().from(schema.students);
    expect(rows.find((row) => row.id === studentId)?.name).toBe("Ana García");
  });

  it("rejects an empty name with a clear message", async () => {
    const response = await post(JSON.stringify({ name: "   " }));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Escribe tu nombre para entrar." });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("rejects a missing name", async () => {
    const response = await post(JSON.stringify({}));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "Escribe tu nombre para entrar." });
  });

  it("rejects a name that is too long", async () => {
    const response = await post(JSON.stringify({ name: "a".repeat(41) }));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: "El nombre puede tener como mucho 40 caracteres.",
    });
  });

  it("rejects a body that is not JSON", async () => {
    const response = await post("nombre=Ana");
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: "La petición no es válida." });
  });
});
