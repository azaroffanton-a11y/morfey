import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "@tanstack/react-router";
import { accountUser, watchAccount, type AccountUser } from "@/lib/account";
import { setCloudOwner } from "@/lib/store";
type State = { user: AccountUser | null; ready: boolean };
const Account = createContext<State>({ user: null, ready: false });
export const useAccount = () => useContext(Account);
export function AccountSession({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<State>({ user: null, ready: false });
  const router = useRouter();
  useEffect(() => {
    let active = true;
    let owner: string | null = null;
    function update(user: AccountUser | null) {
      if (!active) return;
      if (owner !== (user?.id ?? null)) {
        owner = user?.id ?? null;
        setCloudOwner(owner);
      }
      setAccount({ user, ready: true });
    }
    const stop = watchAccount((user) => {
      update(user);
      void router.invalidate();
      if (user) void router.options.context?.queryClient.invalidateQueries();
    });
    void accountUser().then(update);
    return () => {
      active = false;
      stop();
    };
  }, [router]);
  return <Account.Provider value={account}>{children}</Account.Provider>;
}
