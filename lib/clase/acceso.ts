// «Cómo entran los alumnos» (#117): pure calculation from os.networkInterfaces().
// Only the URL and the interface name leave the server: nothing else of the system.
import type { NetworkInterfaceInfo } from "node:os";

export type AccessUrl = {
  url: string;
  /** Interface name as the system calls it («Wi-Fi», «Ethernet», «en0»…), to tell them apart. */
  name: string;
  /** False for VPNs and virtual adapters: reachable from this machine, rarely from the students'. */
  likely: boolean;
};

// Adapters that are not the classroom network: VPNs, virtual machines, containers, WSL.
const VIRTUAL_NAME =
  /vethernet|wsl|hyper-v|virtualbox|vbox|vmware|vmnet|docker|^br-|^veth|virbr|tailscale|zerotier|utun|^tun|^tap|^wg|vpn|npcap|loopback/i;
const LAN_NAME = /wi-?fi|wlan|wireless|^en\d|^eth|ethernet|^wl/i;

function ipv4(address: string): number[] | null {
  const parts = address.split(".").map(Number);
  return parts.length === 4 && parts.every((n) => Number.isInteger(n) && n >= 0 && n <= 255) ? parts : null;
}

function isPrivate([a, b]: number[]): boolean {
  return a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
}

/** VPN ranges (100.64/10, used by Tailscale) and VirtualBox's default host-only network (192.168.56/24). */
function isVirtualRange([a, b, c]: number[]): boolean {
  return (a === 100 && b >= 64 && b <= 127) || (a === 192 && b === 168 && c === 56);
}

/**
 * The addresses students can type to reach this server, most likely first.
 * Only IPv4, never loopback or link-local (169.254): those never work from another device.
 */
export function accessUrls(
  interfaces: NodeJS.Dict<NetworkInterfaceInfo[]>,
  target: { protocol: string; port: string },
): AccessUrl[] {
  const port = target.port ? `:${target.port}` : "";
  const found: (AccessUrl & { score: number })[] = [];
  for (const [name, addresses] of Object.entries(interfaces)) {
    for (const info of addresses ?? []) {
      if (info.family !== "IPv4" || info.internal) continue;
      const parts = ipv4(info.address);
      if (!parts || parts[0] === 127 || (parts[0] === 169 && parts[1] === 254)) continue;
      const virtual = VIRTUAL_NAME.test(name) || isVirtualRange(parts);
      const score = (virtual ? 0 : 4) + (isPrivate(parts) ? 2 : 0) + (LAN_NAME.test(name) ? 1 : 0);
      found.push({ url: `${target.protocol}//${info.address}${port}`, name, likely: !virtual, score });
    }
  }
  // Stable sort: equal scores keep the system's order.
  return found.sort((a, b) => b.score - a.score).map(({ url, name, likely }) => ({ url, name, likely }));
}
