import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { metadata } from "@/lib/kendai";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/reset-password")({
  head: () =>
    metadata("Atur Ulang Kata Sandi", "Pulihkan akses akun KendAI dengan kata sandi baru."),
  component: ResetPassword,
});
function ResetPassword() {
  const [valid, setValid] = useState(false);
  const [notice, setNotice] = useState("Memeriksa tautan pemulihan…");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const recovery = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
    if (!recovery) {
      setNotice("Tautan pemulihan tidak valid. Minta tautan baru melalui Lupa kata sandi.");
      return;
    }
    void supabase.auth.getUser().then(({ data }) => {
      setValid(!!data.user);
      setNotice(data.user ? "" : "Tautan kedaluwarsa. Silakan minta tautan baru.");
    });
  }, []);
  async function submit(form: HTMLFormElement) {
    const f = new FormData(form);
    const password = String(f.get("password"));
    if (password !== f.get("confirm")) {
      setNotice("Konfirmasi kata sandi tidak sama.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setNotice(
      error
        ? "Kata sandi belum berhasil diperbarui. Silakan coba kembali."
        : "Kata sandi berhasil diperbarui.",
    );
    if (!error) setValid(false);
    setBusy(false);
  }
  return (
    <main className="workspace max-w-lg">
      <div className="page-heading">
        <h1>Atur ulang kata sandi.</h1>
      </div>
      {notice && (
        <p role="status" className="text-sm text-muted-foreground mb-6">
          {notice}
        </p>
      )}
      {valid && (
        <form
          className="account-form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          <label className="field">
            Kata sandi baru
            <input
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
            />
          </label>
          <label className="field">
            Konfirmasi kata sandi
            <input
              name="confirm"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
            />
          </label>
          <Button disabled={busy} type="submit">
            Simpan kata sandi
          </Button>
        </form>
      )}
      <Button asChild variant="link" className="mt-5">
        <Link to="/">Kembali ke KendAI</Link>
      </Button>
    </main>
  );
}
