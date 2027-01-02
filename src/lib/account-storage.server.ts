import type { Media } from "./media.server";

// Listing by the authenticated owner's prefix makes partial-cleanup retries safe,
// even after narration rows have already been removed.
export async function removeOwnedNarration(media: Media) {
  let paths: string[];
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
