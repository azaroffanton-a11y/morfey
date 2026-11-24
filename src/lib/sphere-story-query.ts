import { queryOptions } from "@tanstack/react-query";
import { loadSphereStory } from "./sphere-story.functions";

export const sphereStoryQuery = (owner: string) =>
  queryOptions({
    queryKey: ["sphere-story", owner],
    queryFn: () => loadSphereStory(),
    staleTime: 0,
    retry: false,
  });
