import { cloudWorldQuery } from "@/lib/cloud-world";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { SphereExperience } from "@/components/SphereExperience";
import { useSuspenseQuery } from "@tanstack/react-query";
import { interruptedEveningQuery, sphereStoryQuery } from "@/lib/sphere-story-query";

export const Route = createFileRoute("/_authenticated/dashboard")({
  loader: async ({ context }) => {
    const world = await context.queryClient.ensureQueryData(cloudWorldQuery(context.userId));
    if (!world?.onboardingComplete) throw redirect({ to: "/onboarding" });
    await Promise.all([
      context.queryClient.ensureQueryData(sphereStoryQuery(context.userId)),
      context.queryClient.ensureQueryData(interruptedEveningQuery(context.userId)),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Ваш Морфей" },
      {
        name: "description",
        content: "Ваш личный вечерний мир с живым Морфеем и тёплым сказочным голосом.",
      },
      { property: "og:title", content: "Ваш Морфей" },
      {
        property: "og:description",
        content: "Спокойный вечер начинается с одного прикосновения к Морфею.",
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
  const { data: interrupted } = useSuspenseQuery(interruptedEveningQuery(userId));
  return <SphereExperience restored={data} interruptedTalk={interrupted} />;
}
