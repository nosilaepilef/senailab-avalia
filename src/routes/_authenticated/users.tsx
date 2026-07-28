import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin-shell";

export const Route = createFileRoute("/_authenticated/users")({
  head: () => ({ meta: [{ title: "Usuários — SENAI LAB Avalia" }] }),
  component: UsersPage,
});

interface Row {
  id: string;
  full_name: string | null;
  email: string | null;
  created_at: string;
}

function UsersPage() {
  const { data: me } = useQuery({
    queryKey: ["session"],
    queryFn: async () => (await supabase.auth.getUser()).data.user,
  });

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["profiles-list", me?.id],
    enabled: !!me?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, email, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  return (
    <AdminShell title="Usuários">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl gradient-primary text-primary-foreground">
          <Users className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm text-muted-foreground">
            Lista de administradores cadastrados. Por questões de segurança, você visualiza
            apenas o seu próprio perfil se não for administrador do sistema.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-card/60" />
      ) : rows.length === 0 ? (
        <div className="glass-panel rounded-2xl p-10 text-center text-sm text-muted-foreground shadow-card">
          Nenhum usuário visível.
        </div>
      ) : (
        <div className="glass-panel overflow-hidden rounded-2xl shadow-card">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60 text-left text-xs uppercase tracking-widest text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Nome</th>
                <th className="px-4 py-3">E-mail</th>
                <th className="px-4 py-3">Desde</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-border/40">
                  <td className="px-4 py-3 font-medium">{r.full_name || "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.email || "—"}</td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(r.created_at).toLocaleDateString("pt-BR")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-muted-foreground">
        Convites e gestão de papéis (admin/equipe) chegam na próxima atualização.
      </p>
    </AdminShell>
  );
}
