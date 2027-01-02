import { or as Color, rr as adjustChannel, sr as Utils } from "./@streamdown/mermaid+[...].mjs";
//#region ../persist/node_modules/khroma/dist/methods/channel.js
var channel = (color, channel) => {
	return Utils.lang.round(Color.parse(color)[channel]);
};
//#endregion
//#region ../persist/node_modules/khroma/dist/methods/transparentize.js
var transparentize = (color, amount) => {
	return adjustChannel(color, "a", -amount);
};
//#endregion
export { channel as n, transparentize as t };
