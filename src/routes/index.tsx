import { createFileRoute, Link } from "@tanstack/react-router";
import { useAccount } from "@/components/AccountSession";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import hero from "@/assets/enchanted-night.jpg";
export const Route = createFileRoute("/")({ head: () => ({ meta: [{ title: "Моя вселенная — ваши сказки на ночь" }, { name: "description", content: "Откройте личную вселенную сказок вашего ребёнка." }, { property: "og:title", content: "Моя вселенная — ваши сказки на ночь" }, { property: "og:description", content: "Личный мир приключений, друзей и волшебных находок." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }), component: Entry });
function Entry() {
  const { user, ready } = useAccount();
  return <AppShell nav={false}><section className="relative"><img src={hero} alt="Мальчик и лис под звёздами" className="home-art w-full object-cover" /><div className="home-shade absolute inset-0" /></section><main className="relative -mt-16 px-6 pb-12 text-center"><h1 className="home-title">Моя вселенная</h1><div className="mt-8"><Button asChild disabled={!ready} className="h-14 rounded-full px-8"><Link to={user ? "/dashboard" : "/auth"}>{user ? "Открыть мою вселенную" : "Войти в свой мир"}</Link></Button></div></main></AppShell>;
}