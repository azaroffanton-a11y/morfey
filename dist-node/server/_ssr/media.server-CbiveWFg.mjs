import { t as AwsClient } from "../_libs/aws4fetch.mjs";
import { t as eveningLog } from "./evening-log.server-CPGLMv12.mjs";
import { t as SPHERE_NARRATION_BUCKET } from "./sphere-story-B3OXGUqU.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/media.server-CbiveWFg.js
function cloudMedia(client, area, owner) {
	const bucket = () => client.storage.from(area);
	const scoped = (path) => {
		if (!path.startsWith(`${owner}/`)) throw new Error("Invalid storage scope");
		return path;
	};
	return {
		async put(path, file, contentType) {
			const { error } = await bucket().upload(scoped(path), file, {
				contentType,
				upsert: false
			});
			if (error) throw error;
		},
		async exists(path) {
			const slash = scoped(path).lastIndexOf("/");
			const name = path.slice(slash + 1);
			const { data, error } = await bucket().list(path.slice(0, slash), { search: name });
			if (error) throw error;
			return (data ?? []).some((file) => file.name === name && file.metadata?.["size"] !== 0);
		},
		async url(path, seconds) {
			const { data, error } = await bucket().createSignedUrl(scoped(path), seconds);
			if (error || !data) throw error ?? /* @__PURE__ */ new Error("No signed link");
			return data.signedUrl;
		},
		async list() {
			const paths = [];
			const collect = async (folder) => {
				for (let offset = 0;; offset += 100) {
					const { data, error } = await bucket().list(folder, {
						limit: 100,
						offset,
						sortBy: {
							column: "name",
							order: "asc"
						}
					});
					if (error) throw error;
					for (const item of data ?? []) {
						const path = `${folder}/${item.name}`;
						if (!item.id) await collect(path);
						else paths.push(path);
					}
					if (!data || data.length < 100) break;
				}
			};
			await collect(owner);
			return paths;
		},
		async remove(paths) {
			for (let offset = 0; offset < paths.length; offset += 100) {
				const { error } = await bucket().remove(paths.slice(offset, offset + 100).map(scoped));
				if (error) throw error;
			}
		}
	};
}
var MEDIA_LIMIT_MS = 15e3;
var MediaError = class extends Error {
	action;
	status;
	code;
	name = "MediaError";
	constructor(action, status, code, options) {
		super(`Media ${action} failed`, options);
		this.action = action;
		this.status = status;
		this.code = code;
	}
};
var settings;
function configured() {
	if (!settings) {
		const read = (name) => {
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
				retries: 0
			})
		};
	}
	return settings;
}
var SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
var unescaped = (text) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&amp;/g, "&");
function networkCode(failure) {
	const read = (value, key) => typeof value === "object" && value !== null ? value[key] : void 0;
	for (const value of [
		read(read(failure, "cause"), "code"),
		read(failure, "code"),
		read(failure, "name")
	]) if (typeof value === "string" && value) return value;
}
function createMedia(area, owner) {
	if (!SEGMENT.test(area) || !SEGMENT.test(owner)) throw new Error("Invalid storage scope");
	const scope = `${owner}/`;
	function address(path) {
		if (!path.startsWith(scope) || !path.split("/").every((part) => SEGMENT.test(part))) throw new Error("Invalid storage scope");
		const { endpoint, bucket } = configured();
		return `${endpoint}/${bucket}/${area}/${path}`;
	}
	async function send(action, url, init = {}, accepted = []) {
		const started = Date.now();
		const report = (outcome, extra = {}) => eveningLog("media", {
			action,
			outcome,
			ms: Date.now() - started,
			...extra
		});
		let response;
		try {
			response = await configured().signer.fetch(url, {
				...init,
				signal: AbortSignal.timeout(MEDIA_LIMIT_MS)
			});
		} catch (failure) {
			const code = networkCode(failure);
			report("failed", { cause: code });
			throw new MediaError(action, void 0, code, { cause: failure });
		}
		if (!response.ok && !accepted.includes(response.status)) {
			const code = /<Code>([^<]+)<\/Code>/.exec(await response.text().catch(() => ""))?.[1];
			report("refused", {
				status: response.status,
				code
			});
			throw new MediaError(action, response.status, code);
		}
		if (Date.now() - started >= 1500) report("slow", { status: response.status });
		return response;
	}
	return {
		async put(path, file, contentType) {
			await (await send("put", address(path), {
				method: "PUT",
				body: ArrayBuffer.isView(file) ? file : await file.arrayBuffer(),
				headers: { "content-type": contentType }
			})).body?.cancel();
		},
		async exists(path) {
			const response = await send("head", address(path), { method: "HEAD" }, [404]);
			return response.ok && response.headers.get("content-length") !== "0";
		},
		async url(path, seconds) {
			const link = new URL(address(path));
			link.searchParams.set("X-Amz-Expires", String(seconds));
			return (await configured().signer.sign(link.toString(), { aws: { signQuery: true } })).url;
		},
		async list() {
			const { endpoint, bucket } = configured();
			const prefix = `${area}/${scope}`;
			const paths = [];
			let token;
			do {
				const query = new URLSearchParams({
					"list-type": "2",
					prefix
				});
				if (token) query.set("continuation-token", token);
				const body = await (await send("list", `${endpoint}/${bucket}?${query}`)).text();
				for (const match of body.matchAll(/<Key>([^<]*)<\/Key>/g)) {
					const key = unescaped(match[1] ?? "");
					if (key.startsWith(prefix)) paths.push(key.slice(area.length + 1));
				}
				const next = /<NextContinuationToken>([^<]+)<\/NextContinuationToken>/.exec(body)?.[1];
				token = next ? unescaped(next) : void 0;
			} while (token);
			return paths;
		},
		async remove(paths) {
			for (let offset = 0; offset < paths.length; offset += 8) await Promise.all(paths.slice(offset, offset + 8).map(async (path) => {
				await (await send("remove", address(path), { method: "DELETE" }, [404])).body?.cancel();
			}));
		}
	};
}
function narrationMedia(client, owner) {
	return process.env["MEDIA_BUCKET"] ? createMedia(SPHERE_NARRATION_BUCKET, owner) : cloudMedia(client, SPHERE_NARRATION_BUCKET, owner);
}
//#endregion
export { narrationMedia };
