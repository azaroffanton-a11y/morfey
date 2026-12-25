import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAccount } from "@/components/AccountSession";
import { Welcome } from "@/components/Welcome";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Морфей — разговоры и сказки для ребёнка" },
      {
        name: "description",
        content: "Тихий вечерний мир ребёнка: живой Морфей, тёплый голос и персональные сказки.",
      },
      { property: "og:title", content: "Морфей — разговоры и сказки для ребёнка" },
      {
        property: "og:description",
        content: "Живой разговор перед сном и сказка, в которой ваш ребёнок — главный герой.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Entry,
});
// A signed-in family goes straight to Морфей; the loading splash stays over the page until
// the account is known, so they never glimpse the guest screen.
function Entry() {
  const { user, ready } = useAccount();
  const navigate = useNavigate();
  useEffect(() => {
    if (ready && user) void navigate({ to: "/dashboard", replace: true });
  }, [ready, user, navigate]);
  return <Welcome pending={!ready || !!user} />;
}
