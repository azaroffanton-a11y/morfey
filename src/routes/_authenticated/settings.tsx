import { createFileRoute, redirect } from "@tanstack/react-router";

// Preserve published bookmarks without keeping a separate page.
export const Route = createFileRoute("/_authenticated/settings")({
  beforeLoad: () => {
    throw redirect({ to: "/parent", replace: true, statusCode: 301 });
  },
  head: () => ({
    meta: [
      { title: "Профиль ребёнка — Моя вселенная" },
      { name: "description", content: "Краткий профиль ребёнка доступен из родительского чата." },
      { property: "og:title", content: "Профиль ребёнка — Моя вселенная" },
      {
        property: "og:description",
        content: "Краткий профиль ребёнка доступен из родительского чата.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
