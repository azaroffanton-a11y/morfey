import { o as __toESM } from "../_runtime.mjs";
import { a as require_react, i as require_jsx_runtime } from "../_libs/@ai-sdk/react+[...].mjs";
import { S as useRouter } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as accountUser, o as watchAccount } from "./account-B2XVc_MU.mjs";
import { n as setCloudOwner } from "./store-DgJGDVie.mjs";
//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/AccountSession-AhGiXTMq.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var Account = (0, import_react.createContext)({
	user: null,
	ready: false
});
var useAccount = () => (0, import_react.useContext)(Account);
function AccountSession({ children }) {
	const [account, setAccount] = (0, import_react.useState)({
		user: null,
		ready: false
	});
	const router = useRouter();
	(0, import_react.useEffect)(() => {
		let active = true;
		let owner = null;
		function update(user) {
			if (!active) return;
			if (owner !== (user?.id ?? null)) {
				owner = user?.id ?? null;
				setCloudOwner(owner);
			}
			setAccount({
				user,
				ready: true
			});
		}
		const stop = watchAccount((user) => {
			update(user);
			router.invalidate();
			if (user) router.options.context?.queryClient.invalidateQueries();
		});
		accountUser().then(update);
		return () => {
			active = false;
			stop();
		};
	}, [router]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Account.Provider, {
		value: account,
		children
	});
}
//#endregion
export { useAccount as n, AccountSession as t };
