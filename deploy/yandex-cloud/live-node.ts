import type { IncomingMessage } from "node:http";
import type { TLSSocket } from "node:tls";
import { WebSocket } from "ws";
import type { LiveSocket } from "../../src/lib/live-relay.server";

export function upgradeRequest(request: IncomingMessage): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) headers.append(name, item);
  }
  const host = request.headers.host;
  if (!host) throw new Error("Missing voice request host");
  const peer = request.socket.remoteAddress ?? "";
  const trusted = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(peer);
  const forwarded = headers.get("x-forwarded-proto")?.split(",", 1)[0]?.trim().toLowerCase();
  const protocol = (request.socket as TLSSocket).encrypted || (trusted && forwarded === "https") ? "https:" : "http:";
  const origin = new URL(`${protocol}//${host}`).origin;
  const url = new URL(request.url ?? "/", origin);
  if (url.origin !== origin) throw new Error("Invalid voice request URL");
  return new Request(url, { method: request.method ?? "GET", headers });
}

export function liveSocket(socket: WebSocket): LiveSocket {
  return {
    get readyState() { return socket.readyState; },
    send(data) {
      if (socket.bufferedAmount > 16 * 1024 * 1024) throw new Error("Voice connection is too slow");
      socket.send(data);
    },
    close(code = 1000, reason) {
      if (socket.readyState !== WebSocket.OPEN) return socket.terminate();
      socket.close(code, reason);
      const timer = setTimeout(() => socket.terminate(), 1000);
      timer.unref();
      socket.once("close", () => clearTimeout(timer));
    },
    onMessage(handler) { socket.on("message", (data, binary) => handler(binary ? data : data.toString())); },
    onClose(handler) { socket.on("close", handler); },
    onError(handler) { socket.on("error", handler); },
  };
}
