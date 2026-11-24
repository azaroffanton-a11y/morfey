import { queryOptions } from "@tanstack/react-query";
import { loadParentChat } from "./parent-chat.functions";

export const parentChatQuery = (owner: string) =>
  queryOptions({
    queryKey: ["parent-chat", owner],
    queryFn: () => loadParentChat(),
    staleTime: 0,
    refetchInterval: 4000,
    refetchIntervalInBackground: false,
    retry: false,
  });
