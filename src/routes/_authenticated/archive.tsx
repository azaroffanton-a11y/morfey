import { createFileRoute, redirect } from "@tanstack/react-router";

// Preserve published bookmarks without keeping a separate page.
export const Route = createFileRoute("/_authenticated/archive")({
  beforeLoad: () => {
    throw redirect({ to: "/parent", replace: true, statusCode: 301 });
  },
  head: () => ({
    meta: [
      { title: "История сказок — Моя вселенная" },
      { name: "description", content: "Сказки теперь в общей переписке со Сферой." },
      { property: "og:title", content: "История сказок — Моя вселенная" },
      { property: "og:description", content: "Сказки теперь в общей переписке со Сферой." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
