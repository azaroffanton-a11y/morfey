import { queryOptions } from "@tanstack/react-query";
import { loadUniverse } from "./universe.functions";
import { replaceUniverse } from "./store";
export const cloudWorldQuery = (owner: string) =>
  queryOptions({
    queryKey: ["universe", owner],
    queryFn: async () => {
      const world = await loadUniverse();
      if (world) replaceUniverse(world);
      return world;
    },
    staleTime: 0,
    retry: false,
  });
