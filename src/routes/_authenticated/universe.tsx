import { createFileRoute, redirect } from "@tanstack/react-router";

// Preserve published bookmarks without keeping a separate page.
export const Route = createFileRoute("/_authenticated/universe")({
  beforeLoad: () => {
    throw redirect({ to: "/parent", replace: true, statusCode: 301 });
  },
  head: () => ({
    meta: [
      { title: "Память Сферы — Моя вселенная" },
      { name: "description", content: "Мир ребёнка теперь отражён в общей переписке со Сферой." },
      { property: "og:title", content: "Память Сферы — Моя вселенная" },
      {
        property: "og:description",
        content: "Мир ребёнка теперь отражён в общей переписке со Сферой.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
