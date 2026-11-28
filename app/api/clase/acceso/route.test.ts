import { describe, expect, it, vi } from "vitest";

// Outside a request, connection() has nothing to wait for.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: async () => {},
}));

const interfaces = vi.hoisted(() => ({ current: {} as Record<string, unknown[]> }));
vi.mock("node:os", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:os")>()),
  networkInterfaces: () => interfaces.current,
}));

const { GET } = await import("./route");
const call = async (url = "http://localhost:3000/api/clase/acceso") => (await GET(new Request(url))).json();

describe("GET /api/clase/acceso", () => {
  it("da la IP de la red local con el puerto con el que se abrió el panel, y nada más", async () => {
    interfaces.current = {
      lo: [{ address: "127.0.0.1", family: "IPv4", internal: true, netmask: "", mac: "", cidr: null }],
      eth0: [
        { address: "192.168.1.23", family: "IPv4", internal: false, netmask: "255.255.255.0", mac: "aa:bb", cidr: "x" },
      ],
    };
    expect(await call("http://localhost:3001/api/clase/acceso")).toEqual({
      urls: [{ url: "http://192.168.1.23:3001", name: "eth0", likely: true }],
    });
  });

  it("sin red, la lista está vacía", async () => {
    interfaces.current = {
      lo: [{ address: "127.0.0.1", family: "IPv4", internal: true, netmask: "", mac: "", cidr: null }],
    };
    expect(await call()).toEqual({ urls: [] });
  });
});
