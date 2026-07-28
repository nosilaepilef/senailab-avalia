import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell, Info, Loader2, LogOut, Monitor, Palette, ShieldAlert, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const APP_VERSION = "1.0.0";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Configurações — SENAI LAB Avalia" }] }),
  component: SettingsPage,
});

function loadPref<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function savePref<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* noop */
  }
}

function SettingsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [language, setLanguage] = useState<string>(() => loadPref("pref:language", "pt-BR"));
  const [theme, setTheme] = useState<string>(() => loadPref("pref:theme", "system"));
  const [emailNotif, setEmailNotif] = useState<boolean>(() => loadPref("pref:notif-email", true));
  const [pushNotif, setPushNotif] = useState<boolean>(() => loadPref("pref:notif-push", false));

  const changePassword = useMutation({
    mutationFn: async () => {
      if (newPassword.length < 6) throw new Error("A senha precisa ter ao menos 6 caracteres");
      if (newPassword !== confirmPassword) throw new Error("As senhas não conferem");
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Senha alterada com sucesso");
      setNewPassword("");
      setConfirmPassword("");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao alterar senha"),
  });

  async function signOutHere() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  async function signOutAll() {
    const { error } = await supabase.auth.signOut({ scope: "global" });
    if (error) {
      toast.error(error.message);
      return;
    }
    qc.clear();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <AdminShell title="Configurações da conta">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Segurança */}
        <section className="glass-panel rounded-2xl p-6 shadow-card">
          <h2 className="font-display text-lg font-semibold">Segurança</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Altere sua senha de acesso periodicamente.
          </p>
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              changePassword.mutate();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="s-newpass">Nova senha</Label>
              <Input
                id="s-newpass"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={6}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="s-newpass2">Confirmar nova senha</Label>
              <Input
                id="s-newpass2"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                minLength={6}
              />
            </div>
            <Button
              type="submit"
              disabled={changePassword.isPending || !newPassword}
              className="gradient-primary text-primary-foreground"
            >
              {changePassword.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Alterar senha
            </Button>
          </form>
        </section>

        {/* Sessões */}
        <section className="glass-panel rounded-2xl p-6 shadow-card">
          <h2 className="font-display text-lg font-semibold">Sessões ativas</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Encerre a sua sessão neste dispositivo ou desconecte todos ao mesmo tempo.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="outline" onClick={signOutHere}>
              <LogOut className="mr-2 h-4 w-4" /> Sair deste dispositivo
            </Button>
            <Button variant="outline" onClick={signOutAll}>
              <ShieldAlert className="mr-2 h-4 w-4" /> Encerrar todas as sessões
            </Button>
          </div>
          <p className="mt-4 text-xs text-muted-foreground">
            Autenticação em dois fatores estará disponível em breve.
          </p>
        </section>

        {/* Preferências */}
        <section className="glass-panel rounded-2xl p-6 shadow-card">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Palette className="h-5 w-5" /> Preferências
          </h2>
          <div className="mt-5 space-y-4">
            <div className="space-y-2">
              <Label>Idioma</Label>
              <Select
                value={language}
                onValueChange={(v) => {
                  setLanguage(v);
                  savePref("pref:language", v);
                  toast.success("Idioma salvo");
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pt-BR">Português (Brasil)</SelectItem>
                  <SelectItem value="en-US">English (US)</SelectItem>
                  <SelectItem value="es-ES">Español</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Tema</Label>
              <Select
                value={theme}
                onValueChange={(v) => {
                  setTheme(v);
                  savePref("pref:theme", v);
                  toast.success("Preferência de tema salva");
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="system">Automático (sistema)</SelectItem>
                  <SelectItem value="light">Claro</SelectItem>
                  <SelectItem value="dark">Escuro</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </section>

        {/* Notificações */}
        <section className="glass-panel rounded-2xl p-6 shadow-card">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Bell className="h-5 w-5" /> Notificações
          </h2>
          <div className="mt-5 space-y-4">
            <label className="flex items-center justify-between rounded-xl border border-border/60 bg-secondary/40 px-4 py-3">
              <div>
                <p className="text-sm font-medium">E-mail</p>
                <p className="text-xs text-muted-foreground">Resumos e alertas por e-mail.</p>
              </div>
              <Switch
                checked={emailNotif}
                onCheckedChange={(v) => {
                  setEmailNotif(v);
                  savePref("pref:notif-email", v);
                }}
              />
            </label>
            <label className="flex items-center justify-between rounded-xl border border-border/60 bg-secondary/40 px-4 py-3">
              <div>
                <p className="text-sm font-medium">Push no navegador</p>
                <p className="text-xs text-muted-foreground">Notificações em tempo real.</p>
              </div>
              <Switch
                checked={pushNotif}
                onCheckedChange={(v) => {
                  setPushNotif(v);
                  savePref("pref:notif-push", v);
                }}
              />
            </label>
          </div>
        </section>

        {/* Sistema */}
        <section className="glass-panel rounded-2xl p-6 shadow-card lg:col-span-2">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Monitor className="h-5 w-5" /> Sistema
          </h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <InfoBlock label="Versão" value={APP_VERSION} />
            <InfoBlock label="Licença" value="© SENAI · Uso institucional" />
            <InfoBlock label="Ambiente" value="Lovable Cloud" />
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            Para dúvidas ou solicitações de exclusão de conta, entre em contato com o
            administrador principal.
          </p>
        </section>

        {/* Zona de risco */}
        <section className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 shadow-card lg:col-span-2">
          <h2 className="font-display text-lg font-semibold text-destructive">Zona de risco</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            A exclusão da conta é permanente e irreversível.
          </p>
          <Button
            variant="destructive"
            className="mt-4"
            onClick={() =>
              toast.info("Solicite a exclusão ao administrador principal do sistema.")
            }
          >
            <Trash2 className="mr-2 h-4 w-4" /> Solicitar exclusão da conta
          </Button>
        </section>
      </div>
    </AdminShell>
  );
}

function InfoBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-secondary/40 px-4 py-3">
      <p className="text-xs uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}
