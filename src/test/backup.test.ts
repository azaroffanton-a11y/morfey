import { EventEmitter } from "node:events";
import { afterEach, expect, it, vi } from "vitest";

const { spawn, send } = vi.hoisted(() => ({ spawn: vi.fn(), send: vi.fn() }));
vi.mock("node:child_process", () => ({ spawn, default: { spawn } }));
vi.mock("aws4fetch", () => ({ AwsClient: class { fetch = send; } }));

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

it("backs up access grants as well as rows and schema, with no password on the command line", async () => {
  for (const [key, value] of Object.entries({
    DATABASE_MIGRATION_URL: "postgres://owner:local-test-password@127.0.0.1/morfey",
    MEDIA_ENDPOINT: "http://127.0.0.1:5000", MEDIA_BUCKET: "test",
    MEDIA_ACCESS_KEY_ID: "test-id", MEDIA_SECRET_ACCESS_KEY: "test-secret",
  })) vi.stubEnv(key, value);
  spawn.mockImplementation(() => {
    const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter() });
    setTimeout(() => { child.stdout.emit("data", Buffer.alloc(2048)); child.emit("close", 0); }, 0);
    return child;
  });
  send.mockResolvedValueOnce(new Response(null, { status: 200 }))
    .mockResolvedValueOnce(new Response(null, { status: 200, headers: { "content-length": "2048" } }))
    .mockResolvedValueOnce(new Response("<ListBucketResult></ListBucketResult>"));
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  await import("../../deploy/yandex-cloud/backup-db");
  expect(spawn).toHaveBeenCalledWith("pg_dump", ["--format=custom", "--no-owner"], expect.any(Object));
  expect(spawn.mock.calls[0]?.[1]).not.toContain("--no-privileges");
  expect(spawn.mock.calls[0]?.[1].join(" ")).not.toContain("local-test-password");
  expect(send).toHaveBeenCalledTimes(3);
  expect(log).toHaveBeenCalledWith(expect.stringContaining("2048 bytes"));
});
