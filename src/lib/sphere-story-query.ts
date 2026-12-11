import { queryOptions } from "@tanstack/react-query";
import { loadInterruptedEvening, loadSphereStory } from "./sphere-story.functions";

export const sphereStoryQuery = (owner: string) =>
  queryOptions({
    queryKey: ["sphere-story", owner],
    queryFn: () => loadSphereStory(),
    staleTime: 0,
    retry: false,
  });

export const interruptedEveningQuery = (owner: string) => queryOptions({
  queryKey: ["interrupted-evening", owner],
  queryFn: () => loadInterruptedEvening(),
  staleTime: 0,
  retry: false,
});
