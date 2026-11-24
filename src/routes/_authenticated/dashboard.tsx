import { cloudWorldQuery } from "@/lib/cloud-world";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { SphereExperience } from "@/components/SphereExperience";
import { useSuspenseQuery } from "@tanstack/react-query";
import { sphereStoryQuery } from "@/lib/sphere-story-query";

export const Route = createFileRoute("/_authenticated/dashboard")({
  loader: async ({ context }) => {
    const world = await context.queryClient.ensureQueryData(cloudWorldQuery(context.userId));
    if (!world?.onboardingComplete) throw redirect({ to: "/onboarding" });
    return context.queryClient.ensureQueryData(sphereStoryQuery(context.userId));
  },
  head: () => ({
    meta: [
      { title: "Ваша Сфера — Моя вселенная" },
      {
        name: "description",
        content: "Ваш личный вечерний мир с живой Сферой и тёплым сказочным голосом.",
      },
      { property: "og:title", content: "Ваша Сфера — Моя вселенная" },
      {
        property: "og:description",
        content: "Спокойный вечер начинается с одного прикосновения к Сфере.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { userId } = Route.useRouteContext();
  const { data } = useSuspenseQuery(sphereStoryQuery(userId));
  return <SphereExperience restored={data} />;
}
