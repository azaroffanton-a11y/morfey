import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import type { Plugin } from "vite";
import { isRunnableDevEnvironment } from "vite";

import { WebSocket, WebSocketServer } from "ws";

import { liveSocket, upgradeRequest } from "./deploy/yandex-cloud/live-node";

function rejectUpgrade(socket: Duplex, status: number) {
  if (!socket.destroyed) {
    socket.end(
      `HTTP/1.1 ${status} Voice connection rejected\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`,
    );
  }
}

export function liveVoiceDev(): Plugin {
  let dispose = () => {};
  return {
    name: "live-voice-dev",
    apply: "serve",
    configureServer(server) {
      const httpServer = server.httpServer;
      if (!httpServer) throw new Error("Live voice preview requires Vite's HTTP server");
      const sockets = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
      let disposed = false;
      const upgrade = (request: IncomingMessage, socket: Duplex, head: Buffer) => {
        if (request.url?.split("?", 1)[0] !== "/api/live") return;
        socket.on("error", () => {});
        const timer = setTimeout(() => socket.destroy(), 10_000);
        timer.unref();
        void (async () => {
          try {
            const environment = server.environments["ssr"];
            if (!environment || !isRunnableDevEnvironment(environment))
              throw new Error("Live voice preview requires a runnable server environment");
            // The legacy ssrLoadModule runner disables HMR and kept old voice rules.
            const relay = (await environment.runner.import(
              "/src/lib/live-relay.server.ts",
            )) as typeof import("./src/lib/live-relay.server");
            const provider = await environment.runner.import("/src/lib/yandex-realtime.server.ts") as typeof import("./src/lib/yandex-realtime.server");
            const rejection = relay.validateLiveUpgrade(upgradeRequest(request), {
              allowMissingOrigin: true,
            });
            if (rejection) return rejectUpgrade(socket, rejection.status);
            if (socket.destroyed) return;
            sockets.handleUpgrade(request, socket, head, (connection) => {
              const browser = liveSocket(connection);
              relay.bindLiveConnection(browser, {
                waitUntil(task) {
                  void task.catch(() => browser.close(1011, "Voice processing failed"));
                },
              }, (options) => provider.connectYandexRealtime(options, (url, key) => provider.openSocket(url, key, WebSocket)));
            });
          } catch {
            rejectUpgrade(socket, 503);
          } finally {
            clearTimeout(timer);
          }
        })();
      };
      httpServer.on("upgrade", upgrade);
      dispose = () => {
        if (disposed) return;
        disposed = true;
        httpServer.off("upgrade", upgrade);
        httpServer.off("close", dispose);
        for (const socket of sockets.clients) socket.terminate();
        sockets.close();
      };
      httpServer.once("close", dispose);
    },
    closeBundle() {
      dispose();
    },
  };
}
