import { createFileRoute } from "@tanstack/react-router";
import { EmailCodeAccess } from "@/components/EmailCodeAccess";
export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Вход — Морфей" },
      { name: "description", content: "Войдите по коду из письма и вернитесь к своим сказкам." },
      { property: "og:title", content: "Вход — Морфей" },
      { property: "og:description", content: "Вход по коду из письма, без пароля." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <EmailCodeAccess intent="signin" />,
});
