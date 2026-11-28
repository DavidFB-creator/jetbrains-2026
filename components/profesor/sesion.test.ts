import { describe, expect, it } from "vitest";
import { noteSession, sessionExpired } from "./sesion";

const res = (status: number) => new Response(null, { status });

describe("noteSession", () => {
  it("un 401 marca la sesión como caducada y una respuesta buena lo quita", () => {
    expect(sessionExpired()).toBe(false);
    noteSession(res(401));
    expect(sessionExpired()).toBe(true);
    // Other errors (a 500, the server off) say nothing about the session.
    noteSession(res(500));
    expect(sessionExpired()).toBe(true);
    noteSession(res(200));
    expect(sessionExpired()).toBe(false);
    noteSession(res(503));
    expect(sessionExpired()).toBe(false);
  });
});
