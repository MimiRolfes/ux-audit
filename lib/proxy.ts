import { lookup as dnsLookup } from "node:dns/promises";
import { once } from "node:events";
import { createServer, request as httpRequest, type IncomingHttpHeaders } from "node:http";
import { connect, type AddressInfo, type Socket } from "node:net";
import { ALLOWED_PORTS, BlockedAddressError, isPublicIp, stripBrackets } from "./address.ts";

const CONNECT_TIMEOUT_MS = 10_000;

export type ProxyOptions = {
  /** Nur für Tests austauschbar. */
  lookup?: (hostname: string) => Promise<string[]>;
  /** Nur für Tests austauschbar. */
  dial?: (ip: string, port: number) => Socket;
};

export type GuardProxy = {
  url: string;
  /** Hosts, zu denen eine Verbindung verweigert wurde. */
  blocked: Set<string>;
  close: () => Promise<void>;
};

/**
 * Proxy, durch den der gesamte Browser-Verkehr läuft. Er löst jeden Namen einmal auf
 * und verbindet sich mit genau der IP, die er geprüft hat. So greifen weder
 * Weiterleitungen noch nachgeladene Dateien oder DNS-Rebinding.
 */
export async function startGuardProxy({
  lookup = async (hostname) => (await dnsLookup(hostname, { all: true })).map((a) => a.address),
  dial = (ip, port) => connect({ host: ip, port }),
}: ProxyOptions = {}): Promise<GuardProxy> {
  const sockets = new Set<Socket>();
  const blocked = new Set<string>();
  const track = (socket: Socket) => {
    sockets.add(socket);
    socket.on("error", () => socket.destroy());
    socket.once("close", () => sockets.delete(socket));
  };

  async function openChecked(url: URL): Promise<Socket> {
    const port = Number(url.port || 80);
    const refuse = (reason: string) => {
      blocked.add(url.host);
      return new BlockedAddressError(reason);
    };
    if (!ALLOWED_PORTS.includes(port)) throw refuse(`Port ${port} ist gesperrt.`);

    const ips = (await lookup(stripBrackets(url.hostname))).filter(isPublicIp);
    if (ips.length === 0) throw refuse(`${url.hostname} ist keine öffentliche Adresse.`);

    let lastError: unknown;
    for (const ip of ips) {
      const socket = dial(ip, port);
      track(socket);
      try {
        await once(socket, "connect", { signal: AbortSignal.timeout(CONNECT_TIMEOUT_MS) });
        return socket;
      } catch (error) {
        socket.destroy();
        lastError = error;
      }
    }
    throw lastError;
  }

  const statusFor = (error: unknown) => (error instanceof BlockedAddressError ? 403 : 502);

  // http:// - der Browser schickt die vollständige URL an den Proxy.
  const server = createServer(async (req, res) => {
    try {
      const url = URL.parse(req.url ?? "");
      if (url?.protocol !== "http:") throw new BlockedAddressError("Nur http ist erlaubt.");
      const socket = await openChecked(url);
      const headers: IncomingHttpHeaders = { ...req.headers, host: url.host, connection: "close" };
      delete headers["proxy-connection"];
      delete headers["proxy-authorization"];

      const upstream = httpRequest(
        { createConnection: () => socket, method: req.method, path: url.pathname + url.search, headers },
        (reply) => {
          res.writeHead(reply.statusCode ?? 502, reply.headers);
          reply.on("error", () => res.destroy());
          reply.pipe(res);
        },
      );
      upstream.on("error", () => (res.headersSent ? res.destroy() : res.writeHead(502).end()));
      res.on("close", () => socket.destroy());
      req.pipe(upstream);
    } catch (error) {
      res.writeHead(statusFor(error)).end();
    }
  });

  // https:// und WebSockets - der Browser bittet um einen Tunnel zu "host:port".
  server.on("connect", async (req, client: Socket, head: Buffer) => {
    client.on("error", () => client.destroy());
    try {
      const url = URL.parse(`http://${req.url}`);
      if (!url) throw new BlockedAddressError("Ungültiges Ziel.");
      const upstream = await openChecked(url);
      client.on("close", () => upstream.destroy());
      upstream.on("close", () => client.destroy());
      if (client.destroyed) return void upstream.destroy();
      client.write("HTTP/1.1 200 Connection Established\r\n\r\n");
      upstream.write(head);
      client.pipe(upstream).pipe(client);
    } catch (error) {
      client.end(`HTTP/1.1 ${statusFor(error)} Blocked\r\nConnection: close\r\n\r\n`);
    }
  });

  server.on("connection", track);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    blocked,
    close: async () => {
      const closed = once(server, "close");
      server.close();
      for (const socket of sockets) socket.destroy();
      await closed;
    },
  };
}
