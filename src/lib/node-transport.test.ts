import { createServer, IncomingMessage } from "node:http";
import { once } from "node:events";
import { Socket } from "node:net";
import { WebSocket, WebSocketServer } from "ws";
import { describe, expect, it, vi } from "vitest";
import { upgradeRequest } from "../../deploy/yandex-cloud/live-node";
import { openSocket } from "./yandex-realtime.server";
import { validateLiveUpgrade } from "./live-relay.server";
import { nodeExecution, pendingNodeTasks } from "./node-execution.server";

function request(peer: string, proto = "https", origin = "https://morfey.kids") {
  const socket = new Socket();
  Object.defineProperty(socket, "remoteAddress", { value: peer });
  const req = new IncomingMessage(socket);
  req.method = "GET"; req.url = "/api/live";
  req.headers = { host: "morfey.kids", origin, upgrade: "websocket", "x-forwarded-proto": proto };
  return req;
}
describe("Node production transport", () => {
  it("accepts HTTPS from the loopback TLS proxy", () => {
    expect(validateLiveUpgrade(upgradeRequest(request("127.0.0.1")))).toBeNull();
  });
  it("does not trust the forwarded scheme from an outside caller", () => {
    expect(validateLiveUpgrade(upgradeRequest(request("203.0.113.4")))?.status).toBe(403);
  });
  it("rejects a different website and a missing Origin", () => {
    expect(validateLiveUpgrade(upgradeRequest(request("127.0.0.1", "https", "https://other.test")))?.status).toBe(403);
    const req = request("127.0.0.1"); delete req.headers.origin;
    expect(validateLiveUpgrade(upgradeRequest(req))?.status).toBe(403);
  });
  it("sends the provider key through real ws without a preliminary fetch", async () => {
    const http = createServer();
    const ws = new WebSocketServer({ server: http });
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    let authorization: string | undefined;
    ws.on("connection", (_, req) => { authorization = req.headers.authorization; });
    http.listen(0, "127.0.0.1"); await once(http, "listening");
    const address = http.address();
    if (!address || typeof address === "string") throw new Error("Missing port");
    try {
      const socket = await openSocket(`ws://127.0.0.1:${address.port}/`, "local-test-key", WebSocket);
      expect(authorization).toBe("Api-Key local-test-key");
      expect(fetchSpy).not.toHaveBeenCalled();
      socket.close();
    } finally {
      fetchSpy.mockRestore(); for (const client of ws.clients) client.terminate();
      ws.close(); await new Promise<void>((resolve) => http.close(() => resolve()));
    }
  });
  it("retains unfinished background work until it actually finishes", async () => {
    let finish!: () => void;
    const task = new Promise<void>((resolve) => { finish = resolve; });
    nodeExecution().waitUntil(task);
    expect(pendingNodeTasks()).toBe(1);
    finish(); await task; await Promise.resolve(); await Promise.resolve();
    expect(pendingNodeTasks()).toBe(0);
  });
});
