import "#nitro/virtual/polyfills";
import { createServer } from "node:http";
import { toNodeHandler } from "srvx/node";
import { useNitroApp } from "nitro/app";
import { WebSocket, WebSocketServer } from "ws";
import { bindLiveConnection, validateLiveUpgrade } from "../../src/lib/live-relay.server";
import { connectYandexRealtime, openSocket } from "../../src/lib/yandex-realtime.server";
import { drainNode, isNodeDraining, nodeExecution, pendingNodeTasks } from "../../src/lib/node-execution.server";
import { liveSocket, upgradeRequest } from "./live-node";

const middleware = toNodeHandler(useNitroApp().fetch);
const sockets = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
let requests = 0;
const server = createServer((req, res) => {
  if (req.url === "/healthz") {
    res.writeHead(isNodeDraining() ? 503 : 200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ ok: !isNodeDraining() })); return;
  }
  if (isNodeDraining()) { res.writeHead(503, { "Connection": "close" }); res.end(); return; }
  requests++;
  res.once("close", () => requests--);
  middleware(req, res);
});
server.on("upgrade", (req, socket, head) => {
  socket.on("error", () => {});
  const reject = (status: number) => socket.end(`HTTP/1.1 ${status} Rejected\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
  try {
    if (isNodeDraining()) { reject(503); return; }
    if (req.url?.split("?", 1)[0] !== "/api/live") { reject(404); return; }
    const rejected = validateLiveUpgrade(upgradeRequest(req));
    if (rejected) { reject(rejected.status); return; }
    sockets.handleUpgrade(req, socket, head, (connection) => {
      bindLiveConnection(liveSocket(connection), nodeExecution(), (options) =>
        connectYandexRealtime(options, (url, key) => openSocket(url, key, WebSocket)));
    });
  } catch { reject(400); }
});
const port = Number(process.env["PORT"] ?? "3000");
server.listen(port, "127.0.0.1", () => console.log(`Morfey production listening on 127.0.0.1:${port}`));
// Existing voice sessions and paid work finish; no forced timeout or automatic replay.
process.once("SIGTERM", () => {
  drainNode();
  server.close();
  const timer = setInterval(() => {
    if (sockets.clients.size || requests || pendingNodeTasks()) return;
    clearInterval(timer); sockets.close(); process.exit(0);
  }, 250);
});
