import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  useNavigate,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AccountProvider, useAccount } from "@/components/kendai/account-context";
import { isDashboardPath,shouldRedirectToManagement } from "@/lib/dashboard-policy";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AppShell } from "@/components/kendai/app-shell";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "KendAI — Academic Intelligence" },
      { name: "description", content: "Asisten AI untuk riset, karya ilmiah, dan pendidikan." },
      { name: "author", content: "KendAI" },
      { property: "og:title", content: "KendAI — Academic Intelligence" },
      { property: "og:description", content: "Research Smarter. Create Better. Teach Beyond." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;650;700;750;800&family=JetBrains+Mono:wght@400;500&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <AccountProvider>
        <WorkspaceRouter/>
        <Toaster />
      </AccountProvider>
    </QueryClientProvider>
  );
}

function WorkspaceRouter(){
 const pathname=useRouterState({select:s=>s.location.pathname});
 const navigate=useNavigate();
 const {user,ready,account,accountError,refresh}=useAccount();
 const qc=useQueryClient();
 const dashboard=isDashboardPath(pathname);
 const recovery=pathname.replace(/\/+$/,"")==="/reset-password";
 const redirect=!!user&&!!account&&shouldRedirectToManagement(account.roles,pathname);
 useEffect(()=>{if(redirect)void navigate({to:"/modules/$module",params:{module:"dashboard"},replace:true});},[redirect,navigate]);
 // Dashboard routes render their own shell, never the consumer header or drawer.
 if(dashboard||recovery)return <Outlet/>;
 if(!ready||redirect||(user&&!account&&!accountError))return <div className="management-gate" role="status"><span className="brand-name">Kend<span>AI</span></span><p>Menyiapkan ruang kerja sesuai hak akses…</p></div>;
 if(user&&!account&&accountError)return <div className="management-gate"><span className="brand-name">Kend<span>AI</span></span><p role="alert">Profil atau hak akses belum dapat diverifikasi.</p><div className="flex gap-2"><Button onClick={refresh}>Coba lagi</Button><Button variant="outline" onClick={async()=>{try{const {error}=await supabase.auth.signOut();if(error)throw error;await qc.cancelQueries();qc.clear();await navigate({to:"/",replace:true});}catch{toast.error("Belum berhasil keluar.");}}}>Keluar</Button></div></div>;
 return <AppShell><Outlet/></AppShell>;
}
