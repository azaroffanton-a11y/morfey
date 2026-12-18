import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// Listing by the authenticated owner's prefix makes partial-cleanup retries safe,
// even after narration rows have already been removed.
export async function removeOwnedNarration(client: SupabaseClient<Database>, owner: string) {
  const bucket = client.storage.from("sphere-narration");
  const paths: string[] = [];
  async function collect(folder: string) {
    if (!folder.startsWith(`${owner}/`) && folder !== owner)
      throw new Error("Invalid storage scope");
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await bucket.list(folder, {
        limit: 100,
        offset,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) throw new Error("Не удалось проверить записи аккаунта.");
      for (const item of data ?? []) {
        const path = `${folder}/${item.name}`;
        if (!item.id) await collect(path);
        else paths.push(path);
      }
      if (!data || data.length < 100) break;
    }
  }
  await collect(owner);
  for (let offset = 0; offset < paths.length; offset += 100) {
    const { error } = await bucket.remove(paths.slice(offset, offset + 100));
    if (error)
      throw new Error("Данные очищены, но записи пока не удалены. Повторите удаление аккаунта.");
  }
}
