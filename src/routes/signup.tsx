import { createFileRoute } from "@tanstack/react-router";
import { EmailCodeAccess } from "@/components/EmailCodeAccess";
export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Создать аккаунт — Морфей" },
      {
        name: "description",
        content: "Создайте аккаунт по почте: Морфей познакомится с ребёнком и расскажет первую сказку.",
      },
      { property: "og:title", content: "Создать аккаунт — Морфей" },
      { property: "og:description", content: "Регистрация по коду из письма, без пароля." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <EmailCodeAccess intent="signup" />,
});
