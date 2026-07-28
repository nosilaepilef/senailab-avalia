import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Eye, Search, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CRITERIA, computeAverage } from "@/lib/eval-config";

export const Route = createFileRoute("/_authenticated/evaluations")({
  head: () => ({ meta: [{ title: "Avaliações — SENAI LAB Avalia" }] }),
  component: EvaluationsPage,
});

interface EvalRow {
  id: string;
  project_id: string;
  project_name: string;
  evaluator_name: string;
  evaluator_institution: string;
  evaluator_email: string | null;
  comment: string | null;
  created_at: string;
  score_innovation: number;
  score_creativity: number;
  score_alignment: number;
  score_prototype: number;
  score_presentation: number;
  score_posture: number;
}

function EvaluationsPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [viewing, setViewing] = useState<EvalRow | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["all-evaluations"],
    queryFn: async () => {
      const [ev, pr] = await Promise.all([
        supabase.from("evaluations").select("*").order("created_at", { ascending: false }),
        supabase.from("projects").select("id, name"),
      ]);
      if (ev.error) throw ev.error;
      if (pr.error) throw pr.error;
      const map = new Map((pr.data ?? []).map((p) => [p.id, p.name]));
      return (ev.data ?? []).map((e) => ({
        ...e,
        project_name: map.get(e.project_id) || "—",
      })) as EvalRow[];
    },
  });

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("evaluations").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Avaliação removida");
      qc.invalidateQueries({ queryKey: ["all-evaluations"] });
      qc.invalidateQueries({ queryKey: ["ranking"] });
      qc.invalidateQueries({ queryKey: ["project-detail"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const filtered = useMemo(() => {
    const term = q.toLowerCase().trim();
    if (!term || !data) return data ?? [];
    return data.filter(
      (e) =>
        e.project_name.toLowerCase().includes(term) ||
        e.evaluator_name.toLowerCase().includes(term) ||
        e.evaluator_institution.toLowerCase().includes(term),
    );
  }, [data, q]);

  return (
    <AdminShell title="Avaliações">
      <div className="mb-4 relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar por projeto, avaliador, instituição..."
          className="pl-9"
        />
      </div>

      <div className="glass-panel overflow-hidden rounded-2xl shadow-card">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary/60">
              <tr className="text-left text-xs uppercase tracking-widest text-muted-foreground">
                <th className="px-4 py-3">Projeto</th>
                <th className="px-4 py-3">Avaliador</th>
                <th className="px-4 py-3">Instituição</th>
                <th className="px-4 py-3">Data</th>
                {CRITERIA.map((c) => (
                  <th key={c.key} className="px-2 py-3 text-center">
                    {c.label.split(" ")[0]}
                  </th>
                ))}
                <th className="px-4 py-3 text-center">Média</th>
                <th className="px-4 py-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={13} className="p-8 text-center text-muted-foreground">
                    Carregando...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={13} className="p-8 text-center text-muted-foreground">
                    Nenhuma avaliação encontrada.
                  </td>
                </tr>
              ) : (
                filtered.map((e) => {
                  const avg = computeAverage(e as unknown as Record<string, number>);
                  return (
                    <tr key={e.id} className="hover:bg-secondary/40">
                      <td className="px-4 py-3 font-medium">{e.project_name}</td>
                      <td className="px-4 py-3">{e.evaluator_name}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {e.evaluator_institution}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {new Date(e.created_at).toLocaleString("pt-BR")}
                      </td>
                      {CRITERIA.map((c) => (
                        <td key={c.key} className="px-2 py-3 text-center">
                          {Number((e as unknown as Record<string, number>)[c.key]).toFixed(0)}
                        </td>
                      ))}
                      <td className="px-4 py-3 text-center">
                        <span className="rounded-full gradient-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">
                          {avg.toFixed(2)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setViewing(e)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              if (confirm("Remover esta avaliação?")) del.mutate(e.id);
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Detalhe da avaliação</DialogTitle>
          </DialogHeader>
          {viewing && (
            <div className="space-y-4 text-sm">
              <div>
                <div className="text-xs uppercase tracking-widest text-muted-foreground">Projeto</div>
                <div className="font-semibold">{viewing.project_name}</div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">Avaliador</div>
                  <div>{viewing.evaluator_name}</div>
                </div>
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">Instituição</div>
                  <div>{viewing.evaluator_institution}</div>
                </div>
                {viewing.evaluator_email && (
                  <div className="col-span-2">
                    <div className="text-xs uppercase tracking-widest text-muted-foreground">Email</div>
                    <div>{viewing.evaluator_email}</div>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {CRITERIA.map((c) => (
                  <div key={c.key} className="rounded-lg bg-secondary p-2 text-center">
                    <div className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      {c.label.split(" ")[0]}
                    </div>
                    <div className="font-display text-lg font-bold">
                      {Number(
                        (viewing as unknown as Record<string, number>)[c.key],
                      ).toFixed(1)}
                    </div>
                  </div>
                ))}
              </div>
              {viewing.comment && (
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">Comentário</div>
                  <p className="mt-1 whitespace-pre-wrap rounded-lg bg-secondary/60 p-3">
                    {viewing.comment}
                  </p>
                </div>
              )}
              <div className="text-xs text-muted-foreground">
                {new Date(viewing.created_at).toLocaleString("pt-BR")}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}

