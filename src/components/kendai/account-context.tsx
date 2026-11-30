import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getAccount } from "@/lib/account.functions";
import { useServerFn } from "@tanstack/react-start";
const AccountContext = createContext<{
  user: User | null;
  ready: boolean;
  account: Awaited<ReturnType<typeof getAccount>> | undefined;
  refresh: () => void;
  avatar: string;
}>({ user: null, ready: false, account: undefined, refresh: () => {}, avatar: '' });
export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [avatar, setAvatar] = useState('');
  const queryClient = useQueryClient();
  const load = useServerFn(getAccount);
  const { data: account } = useQuery({
    queryKey: ["account", user?.id],
    queryFn: () => load(),
    enabled: !!user,
    retry: 1,
  });
  useEffect(() => {
    const path = account?.profile.avatar_url;
    if (!path) { setAvatar(''); return; }
    let active = true;
    void supabase.storage.from('kendai-avatars').createSignedUrl(path,3600).then(({data}) => { if(active) setAvatar(data?.signedUrl??''); });
    return () => { active=false; };
  },[account?.profile.avatar_url]);
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
      if (event === "SIGNED_OUT") queryClient.clear();
      else if (event === "SIGNED_IN" || event === "USER_UPDATED")
        void queryClient.invalidateQueries({ queryKey: ["account"] });
    });
    void supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setReady(true);
    });
    return () => subscription.unsubscribe();
  }, [queryClient]);
  useEffect(() => {
    const theme = account?.profile.theme ?? "dark";
    const resolved =
      theme === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : theme;
    document.documentElement.dataset["theme"] = resolved;
    document.documentElement.dataset["animation"] = account?.profile.animation ?? "Optimal";
    document.documentElement.style.setProperty(
      "--workspace-font",
      `${account?.profile.font_size ?? 14}px`,
    );
  }, [account]);
  return (
    <AccountContext.Provider
      value={{
        user,
        ready,
        account,
        avatar,
        refresh: () => {
          void queryClient.invalidateQueries({ queryKey: ["account"] });
        },
      }}
    >
      {children}
    </AccountContext.Provider>
  );
}
export const useAccount = () => useContext(AccountContext);
