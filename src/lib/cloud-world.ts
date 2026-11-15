import { queryOptions } from "@tanstack/react-query";
import { initializeUniverse, loadUniverse } from "./universe.functions";
import { legacyUniverse, markLegacyImported, replaceUniverse } from "./store";
import { createSeed } from "./seed";
export const cloudWorldQuery = (owner: string) => queryOptions({
  queryKey: ["universe", owner],
  queryFn: async () => {
    let world = await loadUniverse();
    if (!world) {
      const existing = legacyUniverse(owner);
      const initial = existing ?? { ...createSeed(), child: { name: "Малыш", age: 5, character: "", hobbies: "", favorites: "" }, stories: [], characters: [], locations: [], artifacts: [], memory: [], lastGeneratedAt: null, job: null };
      await initializeUniverse({ data: initial });
      world = await loadUniverse();
      if (existing) markLegacyImported(owner);
    }
    if (!world) throw new Error("Не удалось открыть вселенную");
    replaceUniverse(world);
    return world;
  }, staleTime: 0, retry: false,
});