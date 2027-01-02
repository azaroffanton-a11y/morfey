// The service's own file storage: one private Object Storage bucket beside the server.
// An account reaches only the files under its own prefix; the check is made here, before
// any request is signed, so a path from another account never leaves the process.
import { AwsClient } from "aws4fetch";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { eveningLog } from "./evening-log.server";
import { cloudMedia } from "./cloud-media.server";
import { SPHERE_NARRATION_BUCKET } from "./sphere-story";

// What the service asks of its file storage. Paths are "<account>/<folder>/<file>".
export type Media = {
  // Stores the file, or throws an error that names the refusal without its message.
  put(path: string, file: Blob | Uint8Array<ArrayBuffer>, contentType: string): Promise<void>;
  // True when a non-empty file is stored at the path.
  exists(path: string): Promise<boolean>;
  // A link the listener's device can open for a limited time without any other credential.
  url(path: string, seconds: number): Promise<string>;
  // Every file of the account.
  list(): Promise<string[]>;
  // Removing a file that is already gone succeeds, so a partial cleanup is safe to repeat.
  remove(paths: string[]): Promise<void>;
};

// The bucket is in the same cloud as the server: a request that takes longer is a fault.
export const MEDIA_LIMIT_MS = 15_000;
// An answer slower than this is written to the journal even when it succeeds.
export const MEDIA_SLOW_MS = 1_500;

// A refusal or a network failure, named without its message: messages can carry file paths.
export class MediaError extends Error {
  override readonly name = "MediaError";
  constructor(
    readonly action: string,
    readonly status?: number,
    readonly code?: string,
    options?: ErrorOptions,
  ) {
    super(`Media ${action} failed`, options);
  }
}

type Settings = { endpoint: string; bucket: string; signer: AwsClient };
let settings: Settings | undefined;

function configured(): Settings {
  if (!settings) {
    const read = (name: string) => {
      const value = process.env[name];
      if (!value) throw new Error(`${name} is not set`);
      return value;
    };
    settings = {
      endpoint: read("MEDIA_ENDPOINT").replace(/\/+$/, ""),
      bucket: read("MEDIA_BUCKET"),
      signer: new AwsClient({
        accessKeyId: read("MEDIA_ACCESS_KEY_ID"),
        secretAccessKey: read("MEDIA_SECRET_ACCESS_KEY"),
        region: process.env["MEDIA_REGION"] ?? "ru-central1",
        service: "s3",
        // A failed request is reported to its caller, who alone knows if repeating is safe.
        retries: 0,
      }),
    };
  }
  return settings;
}

// Only the tests change the settings within one process.
export function resetMedia() {
  settings = undefined;
}

const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

const unescaped = (text: string) =>
  text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

function networkCode(failure: unknown) {
  const read = (value: unknown, key: string) =>
    typeof value === "object" && value !== null ? (value as Record<string, unknown>)[key] : undefined;
  for (const value of [read(read(failure, "cause"), "code"), read(failure, "code"), read(failure, "name")])
    if (typeof value === "string" && value) return value;
  return undefined;
}

// `area` is the kind of files ("sphere-narration"), `owner` the verified account id.
export function createMedia(area: string, owner: string): Media {
  if (!SEGMENT.test(area) || !SEGMENT.test(owner)) throw new Error("Invalid storage scope");
  const scope = `${owner}/`;

  // A path is the account's own: "<owner>/<folder>/<file>", plain segments only.
  function address(path: string) {
    if (!path.startsWith(scope) || !path.split("/").every((part) => SEGMENT.test(part)))
      throw new Error("Invalid storage scope");
    const { endpoint, bucket } = configured();
    return `${endpoint}/${bucket}/${area}/${path}`;
  }

  async function send(action: string, url: string, init: RequestInit = {}, accepted: number[] = []) {
    const started = Date.now();
    const report = (outcome: string, extra: Record<string, string | number | undefined> = {}) =>
      eveningLog("media", { action, outcome, ms: Date.now() - started, ...extra });
    let response: Response;
    try {
      response = await configured().signer.fetch(url, {
        ...init,
        signal: AbortSignal.timeout(MEDIA_LIMIT_MS),
      });
    } catch (failure) {
      const code = networkCode(failure);
      report("failed", { cause: code });
      throw new MediaError(action, undefined, code, { cause: failure });
    }
    if (!response.ok && !accepted.includes(response.status)) {
      const code = /<Code>([^<]+)<\/Code>/.exec(await response.text().catch(() => ""))?.[1];
      report("refused", { status: response.status, code });
      throw new MediaError(action, response.status, code);
    }
    if (Date.now() - started >= MEDIA_SLOW_MS) report("slow", { status: response.status });
    return response;
  }

  return {
    // An existing file at the same path is replaced by the same recording.
    async put(path, file, contentType) {
      const response = await send("put", address(path), {
        method: "PUT",
        body: ArrayBuffer.isView(file) ? file : await file.arrayBuffer(),
        headers: { "content-type": contentType },
      });
      await response.body?.cancel();
    },

    async exists(path) {
      const response = await send("head", address(path), { method: "HEAD" }, [404]);
      return response.ok && response.headers.get("content-length") !== "0";
    },

    async url(path, seconds) {
      const link = new URL(address(path));
      link.searchParams.set("X-Amz-Expires", String(seconds));
      const signed = await configured().signer.sign(link.toString(), { aws: { signQuery: true } });
      return signed.url;
    },

    // However many pages the listing takes.
    async list() {
      const { endpoint, bucket } = configured();
      const prefix = `${area}/${scope}`;
      const paths: string[] = [];
      let token: string | undefined;
      do {
        const query = new URLSearchParams({ "list-type": "2", prefix });
        if (token) query.set("continuation-token", token);
        const body = await (await send("list", `${endpoint}/${bucket}?${query}`)).text();
        for (const match of body.matchAll(/<Key>([^<]*)<\/Key>/g)) {
          const key = unescaped(match[1] ?? "");
          if (key.startsWith(prefix)) paths.push(key.slice(area.length + 1));
        }
        const next = /<NextContinuationToken>([^<]+)<\/NextContinuationToken>/.exec(body)?.[1];
        token = next ? unescaped(next) : undefined;
      } while (token);
      return paths;
    },

    async remove(paths) {
      for (let offset = 0; offset < paths.length; offset += 8)
        await Promise.all(
          paths.slice(offset, offset + 8).map(async (path) => {
            const response = await send("remove", address(path), { method: "DELETE" }, [404]);
            await response.body?.cancel();
          }),
        );
    },
  };
}

// The account's story recordings: the service's own bucket where it is configured, the
// managed cloud's storage elsewhere. `client` is the signed-in owner's own client.
export function narrationMedia(client: SupabaseClient<Database>, owner: string): Media {
  return process.env["MEDIA_BUCKET"]
    ? createMedia(SPHERE_NARRATION_BUCKET, owner)
    : cloudMedia(client, SPHERE_NARRATION_BUCKET, owner);
}
