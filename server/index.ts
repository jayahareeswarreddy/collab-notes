import type { IncomingMessage, ServerResponse } from "node:http";
import type { Duplex } from "node:stream";
import { Server } from "@hocuspocus/server";
import next from "next";
import { collabConfiguration, registerHocuspocus, sweepEmptyNotes, type CollabContext } from "../src/lib/server/collab";

type RequestHandler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;
type UpgradeHandler = (req: IncomingMessage, socket: Duplex, head: Buffer) => Promise<void>;

/**
 * One process, one port: Next.js serves pages and API routes, and WebSocket
 * upgrades on /collab go to Hocuspocus. Sharing the origin means the sync
 * server can read the same session cookie as the app.
 */
export async function startServer(opts: { port: number; withNext?: boolean; dev?: boolean }) {
  let handleRequest: RequestHandler | null = null;
  let handleUpgrade: UpgradeHandler | null = null;

  if (opts.withNext !== false) {
    const app = next({ dev: opts.dev ?? false, port: opts.port });
    await app.prepare();
    handleRequest = app.getRequestHandler();
    handleUpgrade = app.getUpgradeHandler();
  }

  const server = new Server<CollabContext>({
    ...collabConfiguration(),
    port: opts.port,
    quiet: true,
    stopOnSignals: false,
    websocketOptions: { maxPayload: 2 * 1024 * 1024 },

    // Plain HTTP goes to Next.js. Rejecting with no error tells Hocuspocus
    // the request was already handled.
    async onRequest({ request, response }) {
      if (!handleRequest) return;
      await handleRequest(request, response);
      return Promise.reject();
    },

    // Only /collab is ours; other upgrades (e.g. Next.js hot reload) go to Next.
    async onUpgrade({ request, socket, head }) {
      const path = (request.url ?? "").split("?")[0];
      if (path === "/collab") return;
      if (handleUpgrade) await handleUpgrade(request, socket, head);
      else socket.destroy();
      return Promise.reject();
    },
  });

  registerHocuspocus(server.hocuspocus);
  await server.listen();

  // Clean up notes that were created but never written in.
  const sweep = () => {
    try {
      sweepEmptyNotes(server.hocuspocus);
    } catch (err) {
      console.error("[sweepEmptyNotes]", err);
    }
  };
  sweep();
  const timer = setInterval(sweep, 10 * 60 * 1000);
  timer.unref();
  const destroy = server.destroy.bind(server);
  server.destroy = async () => {
    clearInterval(timer);
    return destroy();
  };
  return server;
}

const isMain = !!process.argv[1] && /server[\\/]index\.ts$/.test(process.argv[1]);
if (isMain) {
  const dev = process.env.NODE_ENV !== "production";
  const port = Number(process.env.PORT ?? 3000);
  startServer({ port, dev }).then((server) => {
    console.log(`> Collab Notes ready on http://localhost:${port} (${dev ? "development" : "production"})`);
    const shutdown = async () => {
      await server.destroy();
      process.exit(0);
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  });
}
