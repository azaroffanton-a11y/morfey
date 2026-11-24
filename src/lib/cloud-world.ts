import { queryOptions } from "@tanstack/react-query";
import { initializeUniverse, loadUniverse } from "./universe.functions";
import { legacyUniverse, markLegacyImported, replaceUniverse } from "./store";
export const cloudWorldQuery = (owner: string) =>
  queryOptions({
    queryKey: ["universe", owner],
    queryFn: async () => {
      let world = await loadUniverse();
      if (!world) {
        const existing = legacyUniverse(owner);
        if (existing) {
          await initializeUniverse({ data: existing });
          markLegacyImported(owner);
          world = await loadUniverse();
        }
      }
      if (world) replaceUniverse(world);
      return world;
    },
    staleTime: 0,
    retry: false,
  });
