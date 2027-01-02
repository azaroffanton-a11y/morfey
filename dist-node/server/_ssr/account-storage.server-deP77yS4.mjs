//#region ../persist/node_modules/.nitro/vite/services/ssr/assets/account-storage.server-deP77yS4.js
async function removeOwnedNarration(media) {
	let paths;
	try {
		paths = await media.list();
	} catch {
		throw new Error("Не удалось проверить записи аккаунта.");
	}
	try {
		await media.remove(paths);
	} catch {
		throw new Error("Данные очищены, но записи пока не удалены. Повторите удаление аккаунта.");
	}
}
//#endregion
export { removeOwnedNarration };
