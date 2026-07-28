import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Award, Download, Medal, Trophy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { computeAverage } from "@/lib/eval-config";

export const Route = createFileRoute("/_authenticated/ranking")({
  head: () => ({ meta: [{ title: "Ranking — SENAI LAB Avalia" }] }),
  component: RankingPage,
});

function RankingPage() {
  const [eventFilter, setEventFilter] = useState<string>("all");

  const { data, isLoading } = useQuery({
    queryKey: ["ranking"], refetchInterval: 15000, refetchOnWindowFocus: true,
    queryFn: async () => {
      const [pr, ev, evs] = await Promise.all([
        supabase.from("projects").select("id, name, team_name, course, event_id"),
        supabase.from("evaluations").select("*"),
        supabase.from("events").select("id, name").order("created_at"),
      ]);
      if (pr.error) throw pr.error;
      if (ev.error) throw ev.error;
      if (evs.error) throw evs.error;
      return { projects: pr.data ?? [], evaluations: ev.data ?? [], events: evs.data ?? [] };
    },
  });

  const ranking = useMemo(() => {
    if (!data) return [];
    const projects =
      eventFilter === "all"
        ? data.projects
        : data.projects.filter((p) => p.event_id === eventFilter);
    return projects
      .map((p) => {
        const evs = data.evaluations.filter((e) => e.project_id === p.id);
        const avgs = evs.map((e) => computeAverage(e as unknown as Record<string, number>));
        const avg = avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : 0;
        return { ...p, avg, count: evs.length };
      })
      .sort((a, b) => b.avg - a.avg);
  }, [data, eventFilter]);

  function exportCSV() {
    const rows = [
      ["Posição", "Projeto", "Equipe", "Curso", "Avaliações", "Média"],
      ...ranking.map((r, i) => [
        i + 1,
        r.name,
        r.team_name || "",
        r.course || "",
        r.count,
        r.avg.toFixed(2),
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ranking-senai-lab-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AdminShell title="Ranking">
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <p className="text-sm text-muted-foreground">
          Classificação automática dos projetos por média geral das avaliações.
        </p>
        <div className="flex gap-2">
          <Select value={eventFilter} onValueChange={setEventFilter}>
            <SelectTrigger className="w-56">
              <SelectValue placeholder="Filtrar por evento" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os eventos</SelectItem>
              {(data?.events ?? []).map((ev) => (
                <SelectItem key={ev.id} value={ev.id}>
                  {ev.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={exportCSV} className="gradient-primary text-primary-foreground">
            <Download className="mr-2 h-4 w-4" /> Exportar CSV
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-card/60" />
      ) : ranking.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center shadow-card">
          <Trophy className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 text-muted-foreground">Ainda não há projetos ou avaliações.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {ranking.map((r, i) => (
            <div
              key={r.id}
              className="glass-panel flex items-center gap-4 rounded-2xl p-4 shadow-card md:p-5"
            >
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-secondary font-display text-xl font-bold">
                {i === 0 ? (
                  <Trophy className="h-6 w-6 text-yellow-500" />
                ) : i === 1 ? (
                  <Medal className="h-6 w-6 text-slate-400" />
                ) : i === 2 ? (
                  <Award className="h-6 w-6 text-amber-700" />
                ) : (
                  <span className="text-muted-foreground">{i + 1}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-display text-base font-semibold leading-tight md:text-lg">
                  {r.name}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {r.team_name || "—"} · {r.course || "—"} · {r.count} avaliaç{r.count === 1 ? "ão" : "ões"}
                </p>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                  Média
                </div>
                <div className="font-display text-2xl font-bold text-gradient-primary md:text-3xl">
                  {r.avg.toFixed(2)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminShell>
  );
}
