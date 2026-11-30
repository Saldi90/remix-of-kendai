import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getAccount, saveThemePreference, repairOwnAccount } from "@/lib/account.functions";
import { useServerFn } from "@tanstack/react-start";
import {
  normalizeTheme, readGuestTheme, resolveTheme, writeGuestTheme,
  type Theme, type ResolvedTheme,
} from "@/lib/appearance";

type Account = Awaited<ReturnType<typeof getAccount>>;
type SignedAvatar = { userId: string; path: string; url: string };
const AccountContext = createContext<{
  user: User | null;
  ready: boolean;
  account: Account | undefined;
  accountError: boolean;
  refresh: () => void;
  avatar: string;
  resolvedTheme: ResolvedTheme;
  setThemePreference: (theme: Theme) => Promise<void>;
}>({
  user: null, ready: false, account: undefined, accountError: false,
  refresh: () => {}, avatar: "", resolvedTheme: "dark",
  setThemePreference: async () => { throw new Error("Account provider unavailable"); },
});

export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [signedAvatar, setSignedAvatar] = useState<SignedAvatar | null>(null);
  const [guestTheme, setGuestTheme] = useState<Theme>("dark");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("dark");
  const queryClient = useQueryClient();
  const load = useServerFn(getAccount);
  const saveTheme = useServerFn(saveThemePreference);
  const repair = useServerFn(repairOwnAccount);
  const { data: account, isError: accountError } = useQuery({
    queryKey: ["account", user?.id],
    queryFn: async () => {
      if (!user) throw new Error("Sesi belum tersedia.");
      let result: Account | undefined;
      try { result = await load(); } catch { /* Profile may be missing. Repair checks verified identity server-side. */ }
      if(result && result.profile.id!==user.id)throw Error("Sesi profil berubah.");
      if(!result || result.roleStatus!=="ready"){
        await repair({data:{userId:user.id}});
        result=await load();
      }
      if(result.profile.id!==user.id||result.roleStatus!=="ready")throw Error("Profil atau role belum siap.");
      return result;
    },
    enabled: !!user,
    retry: 1,
  });
  const avatarPath = account?.profile.avatar_url;
  const userId = user?.id;
  const avatar = userId && avatarPath && signedAvatar?.userId === userId &&
    signedAvatar.path === avatarPath ? signedAvatar.url : "";

  useEffect(() => {
    setSignedAvatar(null);
    if (!userId || !avatarPath) return;
    let active = true;
    const loadAvatar = async () => {
      try {
        const { data } = await supabase.storage.from("kendai-avatars").createSignedUrl(avatarPath, 3600);
        if (active) setSignedAvatar(data?.signedUrl ? { userId, path: avatarPath, url: data.signedUrl } : null);
      } catch {
        if (active) setSignedAvatar(null);
      }
    };
    void loadAvatar();
    const timer = window.setInterval(() => void loadAvatar(), 50 * 60 * 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [userId, avatarPath]);

  useEffect(() => {
    let active = true;
    let authEventReceived = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      authEventReceived = true;
      setUser(session?.user ?? null);
      setReady(true);
      if (event === "SIGNED_OUT") queryClient.clear();
      else if (event === "SIGNED_IN" || event === "USER_UPDATED")
        void queryClient.invalidateQueries({ queryKey: ["account"] });
    });
    void supabase.auth.getUser().then(({ data }) => {
      if (active && !authEventReceived) { setUser(data.user); setReady(true); }
    }).catch(() => {
      if (active && !authEventReceived) { setUser(null); setReady(true); }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, [queryClient]);

  useEffect(() => {
    try { setGuestTheme(readGuestTheme(window.localStorage)); } catch { /* Storage getter can be blocked. */ }
  }, []);

  const preference = user ? normalizeTheme(account?.profile.theme) : guestTheme;
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    function apply() {
      const theme = resolveTheme(preference, media.matches);
      setResolvedTheme(theme);
      document.documentElement.dataset["theme"] = theme;
      document.documentElement.classList.toggle("dark", theme === "dark");
      document.documentElement.style.colorScheme = theme;
    }
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [preference]);

  useEffect(() => {
    document.documentElement.dataset["animation"] = account?.profile.animation ?? "Optimal";
    document.documentElement.style.setProperty("--workspace-font", `${account?.profile.font_size ?? 14}px`);
  }, [account]);

  async function setThemePreference(theme: Theme) {
    if (!ready) throw new Error("Sesi belum siap.");
    if (!user) {
      setGuestTheme(theme);
      try { writeGuestTheme(window.localStorage, theme); } catch { /* Storage getter can be blocked. */ }
      return;
    }
    if (!account) throw new Error("Profil belum dimuat.");
    const key = ["account", user.id];
    const saved = await saveTheme({ data: { theme } });
    await queryClient.cancelQueries({ queryKey: key, exact: true });
    queryClient.setQueryData<Account>(key, (previous) => previous ? {
      ...previous, profile: { ...previous.profile, theme: saved.theme },
    } : undefined);
    void queryClient.invalidateQueries({ queryKey: key, exact: true });
  }

  return (
    <AccountContext.Provider value={{
      user, ready, account, accountError, avatar, resolvedTheme, setThemePreference,
      refresh: () => { void queryClient.invalidateQueries({ queryKey: ["account", user?.id] }); },
    }}>
      {children}
    </AccountContext.Provider>
  );
}
export const useAccount = () => useContext(AccountContext);
