import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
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
      supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user.id !== verified?.id) verified = null;
      });
    }
    if (verified && Date.now() - verified.at < RECHECK_MS) return { userId: verified.id };
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      verified = null;
      throw redirect({ to: "/auth" });
    }
    verified = { id: data.user.id, at: Date.now() };
    setCloudOwner(data.user.id);
    return { userId: data.user.id };
  },
  loader: async ({ context }) => {
    await context.queryClient.fetchQuery(cloudWorldQuery(context.userId));
  },
  errorComponent: () => (
    <div className="p-8 text-center text-foreground" role="alert">
      Не удалось загрузить вселенную. Обновите страницу — ваши сказки сохранены.
    </div>
  ),
  component: () => <Outlet />,
});
