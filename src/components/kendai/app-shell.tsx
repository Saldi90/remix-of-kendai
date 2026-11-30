import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Menu,
  X,
  Plus,
  MessageSquare,
  Grid2X2,
  History,
  Settings2,
  LogOut,
  ChevronDown,
  Zap,
  ArrowUpRight,
  Bell,
  UserRound,
  Sun,
  Moon,
  ShieldCheck,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { useAccount } from "./account-context";
import { AccountDialog } from "./account-dialog";
import { listConversations } from "@/lib/account.functions";
import { nextTheme } from "@/lib/appearance";
import { toast } from "sonner";
import { DEFAULT_SIDEBAR_OPEN } from "@/lib/kendai";
import { supabase } from "@/integrations/supabase/client";
export function IconButton({
  label,
  children,
  onClick,
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button size="icon" variant="ghost" aria-label={label} onClick={onClick}>
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
export function AppShell({ children }: { children: ReactNode }) {
  const [sidebar, setSidebar] = useState(DEFAULT_SIDEBAR_OPEN);
  const [authOpen, setAuthOpen] = useState(false);
  const [dialog, setDialog] = useState<"login" | "profile" | "settings">("login");
  const [info, setInfo] = useState<"notifications" | "billing" | null>(null);
  const themePending = useRef(false);
  const [search, setSearch] = useState("");
  const { user, account, avatar, resolvedTheme, setThemePreference } = useAccount();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const loadHistory = useServerFn(listConversations);
  const { data: history } = useQuery({
    queryKey: ["conversations", user?.id],
    queryFn: () => loadHistory(),
    enabled: !!user && sidebar,
  });
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebar(false);
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);
  function open(kind: "login" | "profile" | "settings") {
    setDialog(kind);
    setAuthOpen(true);
    setSidebar(false);
  }
  async function logout() {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      await queryClient.cancelQueries();
      queryClient.clear();
      setSidebar(false);
      await navigate({ to: "/", replace: true });
    } catch {
      toast.error("Belum berhasil keluar. Silakan coba kembali.");
    }
  }
  async function toggleTheme() {
    if (themePending.current) return;
    themePending.current = true;
    try {
      await setThemePreference(nextTheme(resolvedTheme));
    } catch {
      toast.error("Preferensi tampilan belum berhasil disimpan.");
    } finally {
      themePending.current = false;
    }
  }
  return (
    <TooltipProvider delayDuration={250}>
      <div className="app-frame">
        <header className="app-header">
          <div className="flex items-center gap-3">
            <IconButton label="Buka menu" onClick={() => setSidebar((v) => !v)}>
              <Menu />
            </IconButton>
            <Link to="/" className="flex items-center gap-2 no-underline text-foreground">
              <span className="brand-name">
                Kend<span>AI</span>
              </span>
            </Link>
            <span className="header-divider" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="desktop-only text-xs text-muted-foreground">
                  Ruang kerja akademik
                  <ChevronDown className="size-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => void navigate({ to: "/" })}>
                  AI Chat
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => void navigate({ to: "/modules" })}>
                  AI Module Store
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              className="upgrade-cta"
              variant="outline"
              onClick={() => setInfo("billing")}
            >
              <Zap className="upgrade-cta-icon" aria-hidden="true" />
              <span>Upgrade</span>
              <ArrowUpRight className="upgrade-cta-arrow" aria-hidden="true" />
            </Button>
            <div className="desktop-only">
              <IconButton label="Notifikasi" onClick={() => setInfo("notifications")}>
                <Bell className="size-4" />
              </IconButton>
            </div>
            <IconButton label="Ganti tampilan" onClick={() => void toggleTheme()}>
              {resolvedTheme === "light" ? <Moon className="size-4" /> : <Sun className="size-4" />}
            </IconButton>
            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon" variant="secondary" aria-label="Menu akun" className="overflow-hidden">
                    {avatar ? <img src={avatar} alt="" className="size-full object-cover rounded-md" /> : <UserRound className="size-4" />}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => open("profile")}>
                    Profil akademik
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => open("settings")}>Preferensi</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => void logout()}>Keluar</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button variant="secondary" size="sm" onClick={() => open("login")}>
                Masuk
              </Button>
            )}
          </div>
        </header>
        {sidebar && (
          <>
            <div className="drawer-scrim" onClick={() => setSidebar(false)} aria-hidden="true" />
            <aside className="sidebar" aria-label="Menu utama">
              <div className="flex justify-between items-center">
                <span className="brand-name">
                  Kend<span>AI</span>
                </span>
                <IconButton label="Tutup menu" onClick={() => setSidebar(false)}>
                  <X />
                </IconButton>
              </div>
              <Button
                onClick={() => {
                  setSidebar(false);
                  void navigate({ to: "/" });
                }}
              >
                <Plus />
                Percakapan baru
              </Button>
              <label className="field">
                <span className="sr-only">Cari menu</span>
                <input
                  placeholder="Cari menu atau percakapan…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <div>
                <p className="sidebar-label">Ruang kerja</p>
                <nav>
                  {[
                    { to: "/" as const, label: "AI Chat", icon: MessageSquare },
                    { to: "/modules" as const, label: "AI Module Store", icon: Grid2X2 },
                    { to: "/history" as const, label: "Riwayat percakapan", icon: History },
                  ]
                    .filter((n) => n.label.toLowerCase().includes(search.toLowerCase()))
                    .map(({ to, label, icon: Icon }) => (
                      <Link key={to} to={to} onClick={() => setSidebar(false)}>
                        <Icon className="size-4" />
                        {label}
                      </Link>
                    ))}
                  {account?.isAdmin && (
                    <Link to="/admin" onClick={() => setSidebar(false)}>
                      <ShieldCheck className="size-4" />
                      Admin Control Center
                    </Link>
                  )}
                </nav>
              </div>
              <div className="min-h-0 overflow-auto flex-1">
                <p className="sidebar-label">Percakapan terbaru</p>
                <nav>
                  {history
                    ?.filter((h) => h.title.toLowerCase().includes(search.toLowerCase()))
                    .slice(0, 12)
                    .map((h) => (
                      <Link
                        key={h.id}
                        to="/chat/$id"
                        params={{ id: h.id }}
                        onClick={() => setSidebar(false)}
                      >
                        <MessageSquare className="size-3 shrink-0" />
                        <span className="truncate">{h.title}</span>
                      </Link>
                    ))}
                </nav>
                {!history?.length && (
                  <p className="px-3 text-xs text-muted-foreground">
                    {user ? "Belum ada percakapan." : "Masuk untuk melihat riwayat."}
                  </p>
                )}
              </div>
              <section className="sidebar-credit" aria-label="Kredit percobaan">
                <div className="sidebar-credit-heading">
                  <Zap className="size-4 text-primary shrink-0" aria-hidden="true" />
                  <span>Sisa kredit</span>
                </div>
                <div className="sidebar-credit-balance">
                  <strong>{account?.wallet?.trial_credits ?? "—"}</strong>
                  <span>kredit percobaan</span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setSidebar(false);
                    if (user) setInfo("billing");
                    else open("login");
                  }}
                >
                  <Plus className="size-3" aria-hidden="true" />
                  {user ? "Top up kredit" : "Masuk untuk melihat kredit"}
                </Button>
              </section>
              <div className="flex flex-col gap-2 border-t pt-3">
                <Button
                  variant="ghost"
                  className="justify-start text-xs"
                  onClick={() => open(user ? "settings" : "login")}
                >
                  <Settings2 />
                  Pengaturan
                </Button>
                <Button
                  variant="ghost"
                  className="justify-start text-xs"
                  onClick={() => (user ? void logout() : open("login"))}
                >
                  {user ? <LogOut /> : <UserRound />}
                  {user ? "Keluar" : "Masuk ke KendAI"}
                </Button>
              </div>
            </aside>
          </>
        )}
        {children}
        <AccountDialog key={dialog} open={authOpen} onOpenChange={setAuthOpen} initial={dialog} />
        <Dialog open={!!info} onOpenChange={() => setInfo(null)}>
          <DialogContent>
            <DialogTitle>{info === "billing" ? "Langganan & kredit" : "Notifikasi"}</DialogTitle>
            <DialogDescription>
              {info === "billing"
                ? "Pembayaran dan top up belum diaktifkan. Kredit percobaan Anda tidak berkurang untuk AI Chat tahap awal."
                : "Belum ada notifikasi baru."}
            </DialogDescription>
            {info === "billing" && (
              <div className="flex items-center gap-2 text-sm text-primary">
                <Zap className="size-4" />
                {account?.wallet?.trial_credits ?? "—"} kredit percobaan
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}
