import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAccount } from "@/components/AccountSession";
import { SphereExperience } from "@/components/SphereExperience";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Моя вселенная — живая Сфера" },
      {
        name: "description",
        content: "Тихий вечерний мир ребёнка: живая Сфера, тёплый голос и персональные сказки.",
      },
      { property: "og:title", content: "Моя вселенная — живая Сфера" },
      {
        property: "og:description",
        content: "Одно прикосновение — начало вашего сказочного вечера.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Entry,
});
function Entry() {
  const { user, ready } = useAccount();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && user) void navigate({ to: "/dashboard", replace: true });
  }, [ready, user, navigate]);
  return <SphereExperience />;
}
