// The same file storage contract over the managed cloud's storage, for the environments
// that still run on it (the preview). Its own policies keep an account to its prefix.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { Media } from "./media.server";

export function cloudMedia(client: SupabaseClient<Database>, area: string, owner: string): Media {
  const bucket = () => client.storage.from(area);
  const scoped = (path: string) => {
    if (!path.startsWith(`${owner}/`)) throw new Error("Invalid storage scope");
    return path;
  };
  return {
    async put(path, file, contentType) {
      const { error } = await bucket().upload(scoped(path), file, { contentType, upsert: false });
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
      if (error || !data) throw error ?? new Error("No signed link");
      return data.signedUrl;
    },
    async list() {
      const paths: string[] = [];
      const collect = async (folder: string) => {
        for (let offset = 0; ; offset += 100) {
          const { data, error } = await bucket().list(folder, {
            limit: 100,
            offset,
            sortBy: { column: "name", order: "asc" },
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
    },
  };
}
