import { createFileRoute, redirect } from "@tanstack/react-router";

// Preserve published bookmarks without keeping a separate page.
export const Route = createFileRoute("/_authenticated/archive")({
  beforeLoad: () => {
    throw redirect({ to: "/parent", replace: true, statusCode: 301 });
  },
  head: () => ({
    meta: [
      { title: "История сказок — Морфей" },
      { name: "description", content: "Сказки теперь в общей переписке с Морфеем." },
      { property: "og:title", content: "История сказок — Морфей" },
      { property: "og:description", content: "Сказки теперь в общей переписке с Морфеем." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
