import { createFileRoute } from "@tanstack/react-router";
import { SphereExperience } from "@/components/SphereExperience";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Ваша Сфера — Моя вселенная" },
      { name: "description", content: "Ваш личный вечерний мир с живой Сферой и тёплым сказочным голосом." },
      { property: "og:title", content: "Ваша Сфера — Моя вселенная" },
      { property: "og:description", content: "Спокойный вечер начинается с одного прикосновения к Сфере." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SphereExperience,
});
