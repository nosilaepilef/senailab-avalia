import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin-shell";
import { History } from "lucide-react";

export const Route = createFileRoute("/_authenticated/audit")({
  head: () => ({ meta: [{ title: "Auditoria — SENAI LAB Avalia" }] }),
  component: AuditPage,
});

interface AuditRow {
  id: string;
  table_name: string;
  record_id: string | null;
  actor_user_id: string | null;
  actor_label: string | null;
  action: string;
  old_data: unknown;
  new_data: unknown;
  created_at: string;
}

function AuditPage() {
  const { data: rows = [], isLoading } = useQuery<AuditRow[]>({
    queryKey: ["audit-log"],
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await (supabase.from as any)("audit_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as AuditRow[];
    },
  });

  return (
    <AdminShell title="Auditoria">
      <div className="glass-panel rounded-2xl p-6 shadow-card">
        <div className="mb-4 flex items-center gap-2">
          <History className="h-4 w-4 text-primary" />
          <p className="text-sm text-muted-foreground">Últimas 500 alterações no sistema.</p>
        </div>
        {isLoading ? (
          <div className="h-64 animate-pulse rounded-xl bg-secondary/40" />
        ) : rows.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">Nenhum registro ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="p-2">Data</th>
                  <th className="p-2">Tabela</th>
                  <th className="p-2">Ação</th>
                  <th className="p-2">Ator</th>
                  <th className="p-2">Registro</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-border/60">
                    <td className="p-2 whitespace-nowrap">{format(new Date(r.created_at), "dd/MM HH:mm")}</td>
                    <td className="p-2 font-medium">{r.table_name}</td>
                    <td className="p-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          r.action === "INSERT"
                            ? "bg-success/20 text-success"
                            : r.action === "DELETE"
                              ? "bg-destructive/20 text-destructive"
                              : "bg-primary/10 text-primary"
                        }`}
                      >
                        {r.action}
                      </span>
                    </td>
                    <td className="p-2 text-xs text-muted-foreground">
                      {r.actor_label ?? (r.actor_user_id ? "Admin" : "Sistema")}
                    </td>
                    <td className="p-2 font-mono text-[10px] text-muted-foreground">
                      {r.record_id?.slice(0, 8) ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
