import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resetMail, sendMail } from "./mail.server";

describe("letters through the mail service", () => {
  let server: Server;
  const seen: { authorization: string; body: Record<string, unknown> }[] = [];
  let status = 200;

  beforeAll(async () => {
    server = createServer((request, response) => {
      let text = "";
      request.on("data", (chunk: Buffer) => (text += chunk.toString("utf8")));
      request.on("end", () => {
        seen.push({
          authorization: String(request.headers["authorization"] ?? ""),
          body: JSON.parse(text) as Record<string, unknown>,
        });
        response.writeHead(status, { "content-type": "application/json" }).end("{}");
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("no port");
    process.env["MAIL_ENDPOINT"] = `http://127.0.0.1:${address.port}/v2/email/outbound-emails`;
    process.env["MEDIA_ACCESS_KEY_ID"] = "test-key";
    process.env["MEDIA_SECRET_ACCESS_KEY"] = "test-secret";
    resetMail();
  });
  afterAll(async () => {
    delete process.env["MAIL_ENDPOINT"];
    delete process.env["MEDIA_ACCESS_KEY_ID"];
    delete process.env["MEDIA_SECRET_ACCESS_KEY"];
    resetMail();
    await new Promise((resolve) => server.close(resolve));
  });

  it("sends a signed letter to one address from the service's own", async () => {
    await sendMail({ to: "parent@example.com", subject: "Код", html: "<p>123456</p>", text: "123456" });
    const request = seen.at(-1);
    expect(request?.authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=test-key\/\d{8}\/ru-central1\/ses\/aws4_request/,
    );
    expect(request?.body).toMatchObject({
      FromEmailAddress: expect.stringMatching(/<noreply@morfey\.kids>$/),
      Destination: { ToAddresses: ["parent@example.com"] },
      Content: { Simple: { Subject: { Data: "Код" }, Body: { Text: { Data: "123456" } } } },
    });
  });

  it("a refusal fails the sending", async () => {
    status = 403;
    await expect(
      sendMail({ to: "parent@example.com", subject: "Код", html: "", text: "" }),
    ).rejects.toThrow("Mail was not sent");
  });
});
