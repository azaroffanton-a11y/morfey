import { queryOptions } from "@tanstack/react-query";
import { loadParentChat } from "./parent-chat.functions";

export const parentChatQuery = (owner: string) =>
  queryOptions({
    queryKey: ["parent-chat", owner],
    queryFn: () => loadParentChat(),
    staleTime: 0,
    retry: false,
  });
