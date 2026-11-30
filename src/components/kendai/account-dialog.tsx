import { useEffect, useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAccount } from "./account-context";
import { saveProfile } from "@/lib/account.functions";
import { profileSchema } from "@/lib/kendai";
import logo from "@/assets/kendai-anoa.png.asset.json";
import { AvatarEditor } from './avatar-editor';
export function AccountDialog({
  open,
  onOpenChange,
  initial = "login",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: "login" | "profile" | "settings";
}) {
  const { user, account, accountError, refresh } = useAccount();
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [busy, setBusy] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const passwordId = useId();
  useEffect(() => { setPasswordVisible(false); }, [open, mode]);
  const [notice, setNotice] = useState("");
  const save = useServerFn(saveProfile);
  async function submit(form: HTMLFormElement) {
    setBusy(true);
    setNotice("");
    const values = new FormData(form);
    const email = String(values.get("email"));
    const password = String(values.get("password"));
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setNotice("Tautan pemulihan dikirim. Silakan periksa email Anda.");
      } else if (mode === "register") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: String(values.get("full_name")) },
          },
        });
        if (error) throw error;
        setNotice("Periksa email Anda dan konfirmasi pendaftaran sebelum masuk.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onOpenChange(false);
        toast.success("Selamat datang di KendAI.");
      }
    } catch {
      setNotice(
        mode === "login"
          ? "Email atau kata sandi tidak sesuai, atau email belum dikonfirmasi."
          : "Permintaan belum berhasil. Periksa isian dan coba kembali.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function social(provider: "google") {
    setBusy(true);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: window.location.origin,
      });
      if (result.error) throw result.error;
      if (!result.redirected) onOpenChange(false);
    } catch {
      setNotice("Belum berhasil masuk. Silakan coba kembali.");
    } finally {
      setBusy(false);
    }
  }
  async function update(form: HTMLFormElement) {
    if (!account) return;
    setBusy(true);
    const f = new FormData(form);
    const p = account.profile;
    try {
      const input = profileSchema.parse({
        ...p,
        ...Object.fromEntries(f.entries()),
        font_size: Number(f.get("font_size") ?? p.font_size),
      });
      await save({ data: input });
      refresh();
      toast.success("Perubahan disimpan.");
      onOpenChange(false);
    } catch {
      toast.error("Perubahan belum tersimpan. Periksa isian Anda.");
    } finally {
      setBusy(false);
    }
  }
  const profileView = !!user && initial === "profile";
  const settingsView = !!user && initial === "settings";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90svh] overflow-y-auto max-w-lg">
        <div className={user ? "flex items-center gap-3" : "flex justify-center text-center pt-2"}>
          {user && <img src={logo.url} alt="Maskot KendAI" className="size-12 object-contain" />}
          <div>
            <DialogTitle>
              {!user ? <span className="brand-name">Kend<span>AI</span></span> : profileView ? "Profil akademik" : settingsView ? "Preferensi ruang kerja" : "Akun KendAI"}
            </DialogTitle>
            {!user && <p className="mt-2 text-sm font-medium text-foreground">{mode === "register" ? "Buat akun" : mode === "forgot" ? "Pulihkan kata sandi" : "Masuk ke akun Anda"}</p>}
            <DialogDescription className="mt-2">
              {user
                ? "Ruang kerja pribadi Anda."
                : "Research Smarter. Create Better. Teach Beyond."}
            </DialogDescription>
          </div>
        </div>
        {user && !account ? (
          <div className="space-y-3" role="status">
            <p className="text-sm text-muted-foreground">{accountError ? "Profil atau role akun belum dapat disiapkan. Pastikan email sudah terverifikasi. Coba lagi atau hubungi pengelola." : "Memeriksa profil dan role akun…"}</p>
            {accountError && <Button type="button" variant="outline" onClick={refresh}>Coba lagi</Button>}
          </div>
        ) : user && account ? (
          <form
            className="account-form"
            onSubmit={(e) => {
              e.preventDefault();
              void update(e.currentTarget);
            }}
          >
            {profileView && <><AvatarEditor/><p className="text-xs text-muted-foreground">Role akun: {account.roles.join(", ") || "Belum tersedia"}</p><p className="text-xs text-muted-foreground break-all">ID akun: {user.id}</p></>}
            {profileView ? (
              <div className="form-grid">
                {[
                  { name: "full_name", label: "Nama lengkap" },
                  { name: "username", label: "Username" },
                  { name: "institution", label: "Institusi" },
                  { name: "faculty", label: "Fakultas" },
                  { name: "study_program", label: "Program studi" },
                  { name: "discipline", label: "Bidang keilmuan" },
                  { name: "profession", label: "Profesi" },
                  { name: "country", label: "Negara" },
                ].map(({ name, label }) => (
                  <label className="field" key={name}>
                    {label}
                    <input
                      name={name}
                      defaultValue={String(
                        account.profile[name as keyof typeof account.profile] ?? "",
                      )}
                      maxLength={200}
                    />
                  </label>
                ))}
              </div>
            ) : (
              <div className="form-grid">
                <label className="field">
                  Tampilan
                  <select name="theme" defaultValue={account.profile.theme}>
                    <option value="dark">Gelap</option>
                    <option value="light">Terang</option>
                    <option value="system">Ikuti perangkat</option>
                  </select>
                </label>
                <label className="field">
                  Animasi
                  <select name="animation" defaultValue={account.profile.animation}>
                    {["Ultra", "Optimal", "Lite", "Static"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Ukuran teks
                  <select name="font_size" defaultValue={account.profile.font_size}>
                    {[12, 14, 16, 18, 20].map((v) => (
                      <option key={v} value={v}>
                        {v} px
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  Bahasa jawaban
                  <select name="language" defaultValue={account.profile.language}>
                    <option value="id">Bahasa Indonesia</option>
                    <option value="en">English</option>
                  </select>
                </label>
                <label className="field">
                  Gaya sitasi
                  <select name="citation_style" defaultValue={account.profile.citation_style}>
                    {["APA 7", "IEEE", "Harvard", "Vancouver", "MLA", "Chicago"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <Button disabled={busy} type="submit">
              {busy ? "Menyimpan…" : "Simpan perubahan"}
            </Button>
          </form>
        ) : (
          <>
            <div className="grid gap-2">
              <Button
                variant="outline"
                className="google-button"
                onClick={() => void social("google")}
                disabled={busy}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                Lanjutkan dengan Google
              </Button>
            </div>
            <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              atau lanjutkan dengan email
              <span className="h-px flex-1 bg-border" />
            </div>
            <form
              className="account-form"
              onSubmit={(e) => {
                e.preventDefault();
                void submit(e.currentTarget);
              }}
            >
              {mode === "register" && (
                <label className="field">
                  Nama lengkap
                  <input required name="full_name" maxLength={100} autoComplete="name" />
                </label>
              )}
              <label className="field">
                Email
                <input
                  required
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@institusi.ac.id"
                />
              </label>
              {mode !== "forgot" && (
                <div className="field">
                  <label htmlFor={passwordId}>Kata sandi</label>
                  <div className="relative">
                    <input
                      id={passwordId}
                      required
                      name="password"
                      type={passwordVisible ? "text" : "password"}
                      minLength={8}
                      style={{ paddingRight: "44px" }}
                      autoComplete={mode === "register" ? "new-password" : "current-password"}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground"
                      aria-label={passwordVisible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                      aria-pressed={passwordVisible}
                      aria-controls={passwordId}
                      title={passwordVisible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                      onClick={() => setPasswordVisible(value => !value)}
                    >
                      {passwordVisible ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                    </Button>
                  </div>
                </div>
              )}
              {notice && (
                <p role="status" className="text-xs leading-6 text-primary">
                  {notice}
                </p>
              )}
              <Button type="submit" disabled={busy}>
                {busy
                  ? "Memproses…"
                  : mode === "register"
                    ? "Buat akun"
                    : mode === "forgot"
                      ? "Kirim tautan pemulihan"
                      : "Masuk"}
              </Button>
            </form>
            <div className="flex justify-between text-xs">
              <Button
                variant="link"
                size="sm"
                onClick={() => {
                  setMode(mode === "register" ? "login" : "register");
                  setNotice("");
                }}
              >
                {mode === "register" ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setMode("forgot");
                  setNotice("");
                }}
              >
                Lupa kata sandi?
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
