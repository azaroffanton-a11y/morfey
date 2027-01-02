import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { accountUser, watchAccount } from "@/lib/account";
import { cloudWorldQuery } from "@/lib/cloud-world";
import { setCloudOwner } from "@/lib/store";
// A check made moments ago is reused so moving between private screens does not wait on the
// network; sign-out or an account change clears it. Data access is verified on the server.
const RECHECK_MS = 60_000;
let verified: { id: string; at: number } | null = null;
let watching = false;

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    if (!watching) {
      watching = true;
      watchAccount((user) => {
        if (user?.id !== verified?.id) verified = null;
      });
    }
    if (verified && Date.now() - verified.at < RECHECK_MS) return { userId: verified.id };
    const user = await accountUser();
    if (!user) {
      verified = null;
      throw redirect({ to: "/auth" });
    }
    verified = { id: user.id, at: Date.now() };
    setCloudOwner(user.id);
    return { userId: user.id };
  },
  loader: async ({ context }) => {
    await context.queryClient.fetchQuery(cloudWorldQuery(context.userId));
  },
  errorComponent: () => (
    <main className="p-8 text-center text-foreground" role="alert">
      Не удалось загрузить Морфея. Обновите страницу — ваши сказки сохранены.
    </main>
  ),
  component: () => <Outlet />,
});
