import { createFileRoute, redirect } from "@tanstack/react-router";

// Preserve published bookmarks without keeping a separate page.
export const Route = createFileRoute("/_authenticated/story/$id")({
  beforeLoad: () => {
    throw redirect({ to: "/parent", replace: true, statusCode: 301 });
  },
  head: () => ({
    meta: [
      { title: "Текст сказки — Морфей" },
      { name: "description", content: "Полный текст сказки доступен в родительском чате." },
      { property: "og:title", content: "Текст сказки — Морфей" },
      { property: "og:description", content: "Полный текст сказки доступен в родительском чате." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
