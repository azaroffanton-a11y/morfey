import { cloudWorldQuery } from "@/lib/cloud-world";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ParentChat } from "@/components/ParentChat";
import { parentChatQuery } from "@/lib/parent-chat-query";

export const Route = createFileRoute("/_authenticated/parent")({
  head: () => ({
    meta: [
      { title: "История общения со Сферой — Моя вселенная" },
      {
        name: "description",
        content: "Личная история разговоров ребёнка со Сферой, сказок и родительских сообщений.",
      },
      { property: "og:title", content: "История общения со Сферой — Моя вселенная" },
      {
        property: "og:description",
        content: "Разговоры, сказки и сообщения родителя в одном приватном чате.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    const world = await context.queryClient.ensureQueryData(cloudWorldQuery(context.userId));
    if (!world?.onboardingComplete) throw redirect({ to: "/onboarding" });
    return context.queryClient.ensureQueryData(parentChatQuery(context.userId));
  },
  component: ParentPage,
});

function ParentPage() {
  const { userId } = Route.useRouteContext();
  const { data } = useSuspenseQuery(parentChatQuery(userId));
  return <ParentChat key={userId} owner={userId} history={data} />;
}
