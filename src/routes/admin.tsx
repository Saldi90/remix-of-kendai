import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ShieldCheck } from "lucide-react";
import { metadata } from "@/lib/kendai";
import { getAdminOverview } from "@/lib/account.functions";
import { useAccount } from "@/components/kendai/account-context";
export const Route = createFileRoute("/admin")({
  head: () =>
    metadata("Admin Control Center", "Ringkasan operasional KendAI untuk administrator berwenang."),
  component: Admin,
});
function Admin() {
  const { user } = useAccount();
  const load = useServerFn(getAdminOverview);
  const { data, error } = useQuery({
    queryKey: ["admin", user?.id],
    queryFn: () => load(),
    enabled: !!user,
    retry: false,
  });
  return (
    <main className="workspace">
      <div className="page-heading">
        <span className="welcome-eyebrow">
          <ShieldCheck className="size-3" />
          Restricted access
        </span>
        <h1>Admin Control Center.</h1>
      </div>
      {!user || data?.allowed === false ? (
        <p className="text-sm text-muted-foreground">
          Akses terbatas untuk administrator yang berwenang.
        </p>
      ) : error ? (
        <p role="alert">Ringkasan belum dapat dimuat.</p>
      ) : data?.allowed ? (
        <>
          <dl className="metric-grid">
            {[
              { label: "Pengguna terdaftar", value: data.users },
              { label: "Percakapan", value: data.conversations },
              { label: "Permintaan AI", value: data.requests },
            ].map((m) => (
              <div className="metric" key={m.label}>
                <dt>{m.label}</dt>
                <dd>{m.value}</dd>
              </div>
            ))}
          </dl>
          <h2 className="text-lg mt-10 mb-5">Aktivitas sistem</h2>
          <div className="divide-y border-y">
            {data.audits?.map((a) => (
              <div className="py-4 flex justify-between text-xs" key={a.id}>
                <span>{a.action}</span>
                <span className="text-muted-foreground">
                  {new Date(a.created_at).toLocaleString("id-ID")}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Memeriksa akses…</p>
      )}
    </main>
  );
}
