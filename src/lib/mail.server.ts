// Letters leave through the mail service of the same cloud as the server, signed with the
// service account's own key. Nothing about a letter is written to the journal but its outcome.
import { AwsClient } from "aws4fetch";
import { eveningLog } from "./evening-log.server";

const ENDPOINT = "https://postbox.cloud.yandex.net/v2/email/outbound-emails";
const SENDER_NAME = "Морфей";
const SENDER_ADDRESS = "noreply@morfey.kids";
export const MAIL_LIMIT_MS = 10_000;

let signer: AwsClient | undefined;

function configured(): AwsClient {
  if (!signer) {
    const read = (name: string) => {
      const value = process.env[name];
      if (!value) throw new Error(`${name} is not set`);
      return value;
    };
    // One service account holds both rights, so one key signs files and letters.
    signer = new AwsClient({
      accessKeyId: read("MEDIA_ACCESS_KEY_ID"),
      secretAccessKey: read("MEDIA_SECRET_ACCESS_KEY"),
      region: process.env["MEDIA_REGION"] ?? "ru-central1",
      service: "ses",
      // A letter that may have left is never sent twice by the transport.
      retries: 0,
    });
  }
  return signer;
}

// A display name outside ASCII travels as an encoded word.
const sender = () =>
  `=?UTF-8?B?${Buffer.from(SENDER_NAME, "utf8").toString("base64")}?= <${SENDER_ADDRESS}>`;

export type Letter = { to: string; subject: string; html: string; text: string };

// Resolves once the mail service has accepted the letter; throws otherwise.
export async function sendMail(letter: Letter): Promise<void> {
  const started = Date.now();
  const report = (outcome: string, extra: Record<string, string | number | undefined> = {}) =>
    eveningLog("mail", { outcome, ms: Date.now() - started, ...extra });
  let response: Response;
  try {
    response = await configured().fetch(process.env["MAIL_ENDPOINT"] ?? ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(MAIL_LIMIT_MS),
      body: JSON.stringify({
        FromEmailAddress: sender(),
        Destination: { ToAddresses: [letter.to] },
        Content: {
          Simple: {
            Subject: { Data: letter.subject, Charset: "UTF-8" },
            Body: {
              Html: { Data: letter.html, Charset: "UTF-8" },
              Text: { Data: letter.text, Charset: "UTF-8" },
            },
          },
        },
      }),
    });
  } catch (failure) {
    report("unreachable", { code: failure instanceof Error ? failure.name : undefined });
    throw new Error("Mail was not sent", { cause: failure });
  }
  await response.body?.cancel();
  if (!response.ok) {
    report("refused", { status: response.status });
    throw new Error("Mail was not sent");
  }
  report("sent");
}

// Only the tests change the settings within one process.
export function resetMail() {
  signer = undefined;
}
