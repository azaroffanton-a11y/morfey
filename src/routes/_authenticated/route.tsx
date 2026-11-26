import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { cloudWorldQuery } from "@/lib/cloud-world";
import { setCloudOwner } from "@/lib/store";
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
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
