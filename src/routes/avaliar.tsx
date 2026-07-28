import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { QrCode, ArrowRight, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { SenaiLogo } from "@/components/senai-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/avaliar")({
  head: () => ({
    meta: [
      { title: "Avaliar projeto — SENAI LAB Avalia" },
      { name: "description", content: "Escaneie o QR Code do projeto para avaliar." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ScanPage,
});

function ScanPage() {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function go(e: React.FormEvent) {
    e.preventDefault();
    const raw = code.trim();
    if (!raw || busy) return;
    setBusy(true);
    try {
      // URL colada
      if (raw.includes("/")) {
        const token = raw.split("/").filter(Boolean).pop()!;
        navigate({ to: "/avaliar/$token", params: { token } });
        return;
      }
      // Código curto (LAB-XXXXXX)
      const normalized = raw.toUpperCase();
      if (/^[A-Z]+-[A-Z0-9]+$/.test(normalized)) {
        const { data, error } = await supabase
          .from("projects")
          .select("public_token")
          .eq("short_code", normalized)
          .maybeSingle();
        if (error) throw error;
        if (!data) {
          toast.error("Código não encontrado.");
          return;
        }
        navigate({ to: "/avaliar/$token", params: { token: data.public_token } });
        return;
      }
      // Token direto
      navigate({ to: "/avaliar/$token", params: { token: raw } });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao localizar projeto");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center gradient-hero px-6 py-12">
      <div className="glass-panel w-full max-w-md rounded-3xl p-8 text-center shadow-elegant">
        <SenaiLogo className="mx-auto" />
        <div className="mx-auto mt-8 flex h-20 w-20 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-elegant">
          <QrCode className="h-10 w-10" />
        </div>
        <h1 className="mt-6 font-display text-2xl font-bold">Avaliar projeto</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Escaneie o QR Code disponível no estande do projeto para começar a avaliação.
        </p>

        <div className="my-8 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-xs uppercase tracking-widest text-muted-foreground">ou</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <form onSubmit={go} className="space-y-3 text-left">
          <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Cole o código curto (ex.: LAB-9F3K8X) ou o token da avaliação
          </label>
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="LAB-XXXXXX"
            autoCapitalize="characters"
          />
          <Button
            type="submit"
            disabled={!code.trim() || busy}
            className="w-full gradient-primary text-primary-foreground"
          >
            {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            Continuar <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
