import { createFileRoute, redirect } from "@tanstack/react-router";

// Preserve published bookmarks without keeping a separate page.
export const Route = createFileRoute("/_authenticated/universe")({
  beforeLoad: () => {
    throw redirect({ to: "/parent", replace: true, statusCode: 301 });
  },
  head: () => ({
    meta: [
      { title: "Память Морфея — Морфей" },
      { name: "description", content: "Мир ребёнка теперь отражён в общей переписке с Морфеем." },
      { property: "og:title", content: "Память Морфея — Морфей" },
      {
        property: "og:description",
        content: "Мир ребёнка теперь отражён в общей переписке с Морфеем.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
