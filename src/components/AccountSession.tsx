import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";
import { setCloudOwner } from "@/lib/store";
const Account = createContext<{ user: User | null; ready: boolean }>({ user: null, ready: false });
export const useAccount = () => useContext(Account);
export function AccountSession({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<{ user: User | null; ready: boolean }>({
    user: null,
    ready: false,
  });
  const router = useRouter();
  useEffect(() => {
    let active = true;
    let owner: string | null = null;
    function update(user: User | null) {
      if (!active) return;
      if (owner !== (user?.id ?? null)) {
        owner = user?.id ?? null;
        setCloudOwner(owner);
      }
      setAccount({ user, ready: true });
    }
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED"].includes(event)) return;
      update(session?.user ?? null);
      void router.invalidate();
      if (event !== "SIGNED_OUT") void router.options.context?.queryClient.invalidateQueries();
    });
    void supabase.auth.getUser().then(({ data }) => update(data.user));
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [router]);
  return <Account.Provider value={account}>{children}</Account.Provider>;
}
