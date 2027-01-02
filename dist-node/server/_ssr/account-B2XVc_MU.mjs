import { c as objectType, u as stringType } from "../_libs/zod.mjs";
import { l as createServerFn } from "./createServerFn-CgowwrJG.mjs";
import { t as createSsrRpc } from "./createSsrRpc-pvZekBKd.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/account-B2XVc_MU.js
var requestAccessCode = createServerFn({ method: "POST" }).inputValidator((input) => objectType({ email: stringType().max(400) }).strict().parse(input)).handler(createSsrRpc("cc94814446bf0b3a4d8df25449a7d664bea22396867051101fe2f03cb4b07b4d"));
var confirmAccessCode = createServerFn({ method: "POST" }).inputValidator((input) => objectType({
	email: stringType().max(400),
	code: stringType().max(16)
}).strict().parse(input)).handler(createSsrRpc("05a3ec5079d9aae99589ee1ebff1a8ab0e434afe52751cd573c5c8e697ba8ed3"));
var currentAccount = createServerFn({ method: "GET" }).handler(createSsrRpc("2f0fbfe47f86e5eae1669d65c3809d154021aa548cb4dd2acb6c530f2d394127"));
var endAccountSession = createServerFn({ method: "POST" }).handler(createSsrRpc("45bbde46e495ef4783da0e184531d5223bf95ca3e924fa721b07c6496e6f0a2b"));
var OWN = {
	"BASE_URL": "/",
	"DEV": false,
	"MODE": "production",
	"PROD": true,
	"SSR": true,
	"TSS_DEV_SERVER": "false",
	"TSS_DEV_SSR_STYLES_BASEPATH": "/",
	"TSS_DEV_SSR_STYLES_ENABLED": "true",
	"TSS_DISABLE_CSRF_MIDDLEWARE_WARNING": "false",
	"TSS_INLINE_CSS_ENABLED": "false",
	"TSS_ROUTER_BASEPATH": "",
	"TSS_SERVER_FN_BASE": "/_serverFn/",
	"VITE_ACCOUNT": "own",
	"VITE_SUPABASE_ANON_KEY": "sb_publishable_Oc_DJdti841g1gLTpO0geA_elbdoe8b",
	"VITE_SUPABASE_PROJECT_ID": "jclrhkpebuqrgcimyfxf",
	"VITE_SUPABASE_PUBLISHABLE_KEY": "sb_publishable_Oc_DJdti841g1gLTpO0geA_elbdoe8b",
	"VITE_SUPABASE_URL": "https://c--4cdac622-c970-43b5-b14d-6f258ff664fb-prod.lovable.cloud"
}["VITE_ACCOUNT"] === "own";
var cloud = async () => (await import("./client-Bkfnx0Po.mjs")).supabase;
var KEY = "morfey.session";
var listeners = /* @__PURE__ */ new Set();
var listening = false;
function stored() {
	if (typeof window === "undefined") return null;
	try {
		const value = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
		return value && typeof value.token === "string" && typeof value.id === "string" && typeof value.email === "string" ? {
			token: value.token,
			id: value.id,
			email: value.email
		} : null;
	} catch {
		return null;
	}
}
var userOf = (session) => session ? {
	id: session.id,
	email: session.email
} : null;
function keep(session) {
	try {
		if (session) window.localStorage.setItem(KEY, JSON.stringify(session));
		else window.localStorage.removeItem(KEY);
	} catch {}
	for (const listener of listeners) listener(userOf(session));
}
var failure = (value) => value;
/** The key private requests carry, or null when nobody is signed in. */
async function accountToken() {
	if (OWN) return stored()?.token ?? null;
	const { data } = await (await cloud()).auth.getSession();
	return data.session?.access_token ?? null;
}
/** The account, confirmed by the server; null when nobody is signed in. */
async function accountUser() {
	if (!OWN) {
		const { data } = await (await cloud()).auth.getUser();
		return data.user ? {
			id: data.user.id,
			email: data.user.email ?? null
		} : null;
	}
	const session = stored();
	if (!session) return null;
	try {
		const { account } = await currentAccount();
		if (!account) {
			if (stored()?.token === session.token) keep(null);
			return null;
		}
		return account;
	} catch {
		return userOf(session);
	}
}
/** Calls the listener when someone signs in or out, here or in another tab. */
function watchAccount(listener) {
	if (!OWN) {
		let stop = () => {};
		let stopped = false;
		cloud().then((supabase) => {
			if (stopped) return;
			const { data } = supabase.auth.onAuthStateChange((event, session) => {
				if (![
					"SIGNED_IN",
					"SIGNED_OUT",
					"USER_UPDATED"
				].includes(event)) return;
				listener(session ? {
					id: session.user.id,
					email: session.user.email ?? null
				} : null);
			});
			stop = () => data.subscription.unsubscribe();
		});
		return () => {
			stopped = true;
			stop();
		};
	}
	listeners.add(listener);
	if (!listening && typeof window !== "undefined") {
		listening = true;
		window.addEventListener("storage", (event) => {
			if (event.key !== KEY) return;
			for (const each of listeners) each(userOf(stored()));
		});
	}
	return () => {
		listeners.delete(listener);
	};
}
/** Sends the letter with a code; throws an AccessFailure when it could not. */
async function sendAccessCode(email) {
	if (!OWN) {
		const { error } = await (await cloud()).auth.signInWithOtp({
			email,
			options: {
				shouldCreateUser: true,
				emailRedirectTo: window.location.origin
			}
		});
		if (error) throw error;
		return;
	}
	let outcome;
	try {
		({outcome} = await requestAccessCode({ data: { email } }));
	} catch {
		throw failure({ status: 0 });
	}
	if (outcome === "sent") return;
	if (outcome === "wait" || outcome === "limit") throw failure({ code: "over_email_send_rate_limit" });
	if (outcome === "invalid") throw failure({ code: "email_address_invalid" });
	throw failure({});
}
/** Exchanges the code for a session on this device; throws an AccessFailure when refused. */
async function confirmAccess(email, code) {
	if (!OWN) {
		const { error } = await (await cloud()).auth.verifyOtp({
			email,
			token: code,
			type: "email"
		});
		if (error) throw error;
		return;
	}
	let session;
	try {
		({session} = await confirmAccessCode({ data: {
			email,
			code
		} }));
	} catch {
		throw failure({ status: 0 });
	}
	if (!session) throw failure({ code: "otp_expired" });
	keep(session);
}
/** Ends the session on this device; the server forgets the key when it can be reached. */
async function signOut() {
	if (!OWN) {
		const { error } = await (await cloud()).auth.signOut();
		if (error) throw error;
		return;
	}
	try {
		await endAccountSession();
	} catch {}
	keep(null);
}
//#endregion
export { signOut as a, sendAccessCode as i, accountUser as n, watchAccount as o, confirmAccess as r, accountToken as t };
