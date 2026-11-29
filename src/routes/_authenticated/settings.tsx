import { createFileRoute, redirect } from "@tanstack/react-router";

// Preserve published bookmarks without keeping a separate page.
export const Route = createFileRoute("/_authenticated/settings")({
  beforeLoad: () => {
    throw redirect({ to: "/parent", replace: true, statusCode: 301 });
  },
  head: () => ({
    meta: [
      { title: "Настройки аккаунта — Сфера" },
      {
        name: "description",
        content: "Профиль ребёнка и управление аккаунтом доступны из родительского журнала.",
      },
      { property: "og:title", content: "Настройки аккаунта — Сфера" },
      {
        property: "og:description",
        content: "Профиль ребёнка и управление аккаунтом доступны из родительского журнала.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
