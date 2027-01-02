//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/__23tanstack-start-server-fn-resolver-DiUqLRpO.js
var manifest = {
	"05a3ec5079d9aae99589ee1ebff1a8ab0e434afe52751cd573c5c8e697ba8ed3": {
		functionName: "confirmAccessCode_createServerFn_handler",
		importer: () => import("./_ssr/access.functions-rjk5jBsZ.mjs")
	},
	"2999eff83eae788ceb113e115caa7773e0acd87ac9a44e335230219bc2bc7f4c": {
		functionName: "completeIntroduction_createServerFn_handler",
		importer: () => import("./_ssr/knowledge.functions-b8INQ2Oi.mjs")
	},
	"2f0fbfe47f86e5eae1669d65c3809d154021aa548cb4dd2acb6c530f2d394127": {
		functionName: "currentAccount_createServerFn_handler",
		importer: () => import("./_ssr/access.functions-rjk5jBsZ.mjs")
	},
	"3b18452bf0af0174060c52de094dc86779f81fb68f91c942ad1dbcbcc311da99": {
		functionName: "clearAccountData_createServerFn_handler",
		importer: () => import("./_ssr/knowledge.functions-b8INQ2Oi.mjs")
	},
	"43d2c8376b77d5ec6610c70de596a48526a7d922506baeb01e3fa98887ff615d": {
		functionName: "loadUniverse_createServerFn_handler",
		importer: () => import("./_ssr/universe.functions-DGtjhCM7.mjs")
	},
	"45bbde46e495ef4783da0e184531d5223bf95ca3e924fa721b07c6496e6f0a2b": {
		functionName: "endAccountSession_createServerFn_handler",
		importer: () => import("./_ssr/access.functions-rjk5jBsZ.mjs")
	},
	"4fcb1c384146fd41a6b05ca5fa533d109dfe96ed365a1c240e339995be911df4": {
		functionName: "loadSphereStory_createServerFn_handler",
		importer: () => import("./_ssr/sphere-story.functions-DGoXViZB.mjs")
	},
	"6aab19dbec0505334cead2f93e69728e79da7d3aae9ecc9063a72d839c172c06": {
		functionName: "saveEarlyPlayback_createServerFn_handler",
		importer: () => import("./_ssr/sphere-story.functions-DGoXViZB.mjs")
	},
	"84ce4268e8c191611f231b7bbc9ef26ac5cf15c1555342ca7680e74746a7a2e7": {
		functionName: "saveKnowledge_createServerFn_handler",
		importer: () => import("./_ssr/knowledge.functions-b8INQ2Oi.mjs")
	},
	"b218a5a2e8492f0c6771c59e5be9a2da30266614392f6d83231f4243d58d7e6e": {
		functionName: "savePreferences_createServerFn_handler",
		importer: () => import("./_ssr/universe.functions-DGtjhCM7.mjs")
	},
	"cc94814446bf0b3a4d8df25449a7d664bea22396867051101fe2f03cb4b07b4d": {
		functionName: "requestAccessCode_createServerFn_handler",
		importer: () => import("./_ssr/access.functions-rjk5jBsZ.mjs")
	},
	"d31aaa1fbab276e7a7345912eaf5d549d473ecb7a5c724940489497c30aec60d": {
		functionName: "saveSpherePlayback_createServerFn_handler",
		importer: () => import("./_ssr/sphere-story.functions-DGoXViZB.mjs")
	},
	"dfff3a44a317532cd58772a061c7fab047489b970c8cf3d2dbfb1196e01f891d": {
		functionName: "resetCloudUniverse_createServerFn_handler",
		importer: () => import("./_ssr/universe.functions-DGtjhCM7.mjs")
	},
	"e0673af6216003cea6f86b0b3d1a5fd9cd34e1796892b05a1d189a59241f838a": {
		functionName: "loadInterruptedEvening_createServerFn_handler",
		importer: () => import("./_ssr/sphere-story.functions-DGoXViZB.mjs")
	},
	"e0eb1646e47b70616f5240b85d852737e8518684a2a9808cfa0d2dd5434340f6": {
		functionName: "getNarrationSegment_createServerFn_handler",
		importer: () => import("./_ssr/sphere-story.functions-DGoXViZB.mjs")
	},
	"ebb3157e0ee2920783e2b73297b90a0d330f0ca31f493a96de64205eed2061ea": {
		functionName: "getWaitingSpeech_createServerFn_handler",
		importer: () => import("./_ssr/sphere-story.functions-DGoXViZB.mjs")
	},
	"f7463314247b12da6bd795564018f61bc493b5c86b071006ad658e47366d59ed": {
		functionName: "cancelParentResponse_createServerFn_handler",
		importer: () => import("./_ssr/parent-chat.functions-t22LRvsC.mjs")
	},
	"fe281376509b309c26039656ffa40fce3a9bbd0f21bb78d9e9d77ced1a394e8e": {
		functionName: "loadParentChat_createServerFn_handler",
		importer: () => import("./_ssr/parent-chat.functions-t22LRvsC.mjs")
	}
};
async function getServerFnById(id, access) {
	const serverFnInfo = manifest[id];
	if (!serverFnInfo) throw new Error("Server function info not found for " + id);
	const fnModule = serverFnInfo.module ??= await serverFnInfo.importer();
	if (!fnModule) throw new Error("Server function module not resolved for " + id);
	const action = fnModule[serverFnInfo.functionName];
	if (!action) throw new Error("Server function module export not resolved for serverFn ID: " + id);
	return action;
}
//#endregion
export { getServerFnById as t };
