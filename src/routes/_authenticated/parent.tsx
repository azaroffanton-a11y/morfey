import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ParentChat } from "@/components/ParentChat";
import { parentChatQuery } from "@/lib/parent-chat-query";

export const Route = createFileRoute("/_authenticated/parent")({
  head: () => ({
    meta: [
      { title: "Диалог со Сферой — Моя вселенная" },
      {
        name: "description",
        content: "Приватный диалог родителя со Сферой о ребёнке и его сказочной вселенной.",
      },
      { property: "og:title", content: "Диалог со Сферой — Моя вселенная" },
      {
        property: "og:description",
        content: "Личная переписка со сказочником, сохранённая в вашем аккаунте.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(parentChatQuery(context.userId)),
  component: ParentPage,
});

function ParentPage() {
  const { userId } = Route.useRouteContext();
  const { data } = useSuspenseQuery(parentChatQuery(userId));
  return <ParentChat key={userId} owner={userId} history={data} />;
}
