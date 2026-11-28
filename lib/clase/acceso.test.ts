import type { NetworkInterfaceInfo } from "node:os";
import { describe, expect, it } from "vitest";
import { accessUrls } from "./acceso";

const v4 = (address: string, internal = false): NetworkInterfaceInfo => ({
  address,
  netmask: "255.255.255.0",
  family: "IPv4",
  mac: "00:00:00:00:00:00",
  internal,
  cidr: `${address}/24`,
});
const v6: NetworkInterfaceInfo = {
  address: "fe80::1",
  netmask: "ffff:ffff:ffff:ffff::",
  family: "IPv6",
  mac: "00:00:00:00:00:00",
  internal: false,
  cidr: "fe80::1/64",
  scopeid: 1,
};
const target = { protocol: "http:", port: "3000" };

describe("accessUrls", () => {
  it("un portátil con Windows: la red de verdad primero; VPN, VirtualBox y WSL después", () => {
    const urls = accessUrls(
      {
        Tailscale: [v4("100.83.97.10")],
        "Ethernet 4": [v4("192.168.56.1")], // VirtualBox host-only
        "Loopback Pseudo-Interface 1": [v4("127.0.0.1", true)],
        "vEthernet (WSL (Hyper-V firewall))": [v4("172.23.48.1")],
        "Wi-Fi": [v6, v4("192.168.1.23")],
      },
      target,
    );
    expect(urls).toEqual([
      { url: "http://192.168.1.23:3000", name: "Wi-Fi", likely: true },
      { url: "http://192.168.56.1:3000", name: "Ethernet 4", likely: false },
      { url: "http://172.23.48.1:3000", name: "vEthernet (WSL (Hyper-V firewall))", likely: false },
      { url: "http://100.83.97.10:3000", name: "Tailscale", likely: false },
    ]);
  });

  it("macOS con wifi y cable: las dos, y la de nombre conocido antes", () => {
    const urls = accessUrls(
      { lo0: [v4("127.0.0.1", true)], bridge100: [v4("10.0.0.5")], en0: [v4("10.0.0.8")] },
      target,
    );
    expect(urls.map((u) => u.url)).toEqual(["http://10.0.0.8:3000", "http://10.0.0.5:3000"]);
    expect(urls.every((u) => u.likely)).toBe(true);
  });

  it("sin red: ni loopback, ni 169.254, ni IPv6 → lista vacía", () => {
    expect(accessUrls({ lo: [v4("127.0.0.1", true)], eth0: [v4("169.254.10.2"), v6] }, target)).toEqual([]);
  });

  it("sin puerto en la dirección (80/443), la URL no lleva puerto", () => {
    expect(accessUrls({ eth0: [v4("192.168.0.4")] }, { protocol: "https:", port: "" })[0].url).toBe(
      "https://192.168.0.4",
    );
  });
});
