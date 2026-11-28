/** Port checks shared by demo:preparar and demo:parar. */
import net from "node:net";

/** Busy if something answers on localhost:port or the port can't be bound. Never touches that process. */
export async function portBusy(port: number): Promise<boolean> {
  const answers = await new Promise<boolean>((resolve) => {
    const socket = net.connect({ port, host: "localhost" });
    socket.setTimeout(1_000);
    const done = (busy: boolean) => {
      socket.destroy();
      resolve(busy);
    };
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
  if (answers) return true;
  return new Promise<boolean>((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(true));
    server.listen(port, () => server.close(() => resolve(false)));
  });
}
