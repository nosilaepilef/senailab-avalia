import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Award,
  ClipboardCheck,
  FolderKanban,
  Sparkles,
  Star,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin-shell";
import { CRITERIA, computeAverage } from "@/lib/eval-config";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [{ title: "Dashboard — SENAI LAB Avalia" }],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard-data"], refetchInterval: 15000, refetchOnWindowFocus: true,
    queryFn: async () => {
      const [projectsRes, evaluationsRes] = await Promise.all([
        supabase.from("projects").select("id, name"),
        supabase
          .from("evaluations")
          .select(
            "id, project_id, evaluator_name, created_at, score_innovation, score_creativity, score_alignment, score_prototype, score_presentation, score_posture",
          )
          .order("created_at", { ascending: false }),
      ]);
      if (projectsRes.error) throw projectsRes.error;
      if (evaluationsRes.error) throw evaluationsRes.error;
      return { projects: projectsRes.data ?? [], evaluations: evaluationsRes.data ?? [] };
    },
  });

  const projects = data?.projects ?? [];
  const evaluations = data?.evaluations ?? [];

  const evaluators = new Set(evaluations.map((e) => e.evaluator_name.toLowerCase().trim())).size;
  const averages = evaluations.map((e) => computeAverage(e as unknown as Record<string, number>));
  const globalAvg = averages.length ? averages.reduce((a, b) => a + b, 0) / averages.length : 0;
  const maxScore = averages.length ? Math.max(...averages) : 0;

  // project x average
  const perProject = projects.map((p) => {
    const evs = evaluations.filter((e) => e.project_id === p.id);
    const avg = evs.length
      ? evs.reduce((sum, e) => sum + computeAverage(e as unknown as Record<string, number>), 0) /
        evs.length
      : 0;
    return { name: p.name, avg: Number(avg.toFixed(2)), count: evs.length };
  });
  const leader = [...perProject].sort((a, b) => b.avg - a.avg)[0];

  const radarData = CRITERIA.map((c) => {
    const vals = evaluations
      .map((e) => (e as unknown as Record<string, number>)[c.key])
      .filter((v) => typeof v === "number");
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    return { criterion: c.label.split(" ")[0], value: Number(avg.toFixed(2)) };
  });

  const pieData = perProject
    .filter((p) => p.count > 0)
    .slice(0, 6)
    .map((p) => ({ name: p.name, value: p.count }));

  const timeline: Record<string, number> = {};
  evaluations.forEach((e) => {
    const h = new Date(e.created_at).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    timeline[h] = (timeline[h] || 0) + 1;
  });
  const timelineData = Object.entries(timeline)
    .map(([hour, count]) => ({ hour, count }))
    .slice(-20);

  const last = evaluations[0];

  const CHART_COLORS = [
    "oklch(0.36 0.16 258)",
    "oklch(0.78 0.14 175)",
    "oklch(0.55 0.19 250)",
    "oklch(0.7 0.18 300)",
    "oklch(0.6 0.19 40)",
    "oklch(0.72 0.16 160)",
  ];

  return (
    <AdminShell title="Dashboard">
      {isLoading ? (
        <SkeletonGrid />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <StatCard icon={FolderKanban} label="Projetos" value={projects.length} tone="primary" />
            <StatCard icon={ClipboardCheck} label="Avaliações" value={evaluations.length} tone="accent" />
            <StatCard icon={Users} label="Avaliadores" value={evaluators} />
            <StatCard
              icon={TrendingUp}
              label="Média geral"
              value={globalAvg.toFixed(2)}
              tone="primary"
            />
            <StatCard icon={Star} label="Maior nota" value={maxScore.toFixed(2)} tone="accent" />
            <StatCard
              icon={Award}
              label="Projeto líder"
              value={leader?.name ?? "—"}
              small
            />
            <StatCard
              icon={Sparkles}
              label="Última avaliação"
              value={
                last
                  ? `${last.evaluator_name} · ${new Date(last.created_at).toLocaleString("pt-BR")}`
                  : "—"
              }
              small
            />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <ChartCard title="Projetos × Média">
              {perProject.length === 0 ? (
                <EmptyChart />
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={perProject}>
                    <CartesianGrid stroke="oklch(0.92 0.01 240)" strokeDasharray="3 3" />
                    <XAxis dataKey="name" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis domain={[0, 10]} fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: "oklch(0.96 0.015 240)" }} />
                    <Bar dataKey="avg" radius={[8, 8, 0, 0]} fill="oklch(0.36 0.16 258)" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            <ChartCard title="Comparativo por critério">
              {evaluations.length === 0 ? (
                <EmptyChart />
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="oklch(0.9 0.01 240)" />
                    <PolarAngleAxis dataKey="criterion" fontSize={11} />
                    <Radar
                      dataKey="value"
                      stroke="oklch(0.36 0.16 258)"
                      fill="oklch(0.55 0.19 250)"
                      fillOpacity={0.35}
                    />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            <ChartCard title="Avaliações por projeto">
              {pieData.length === 0 ? (
                <EmptyChart />
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" outerRadius={95} label>
                      {pieData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            <ChartCard title="Linha do tempo de avaliações">
              {timelineData.length === 0 ? (
                <EmptyChart />
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={timelineData}>
                    <CartesianGrid stroke="oklch(0.92 0.01 240)" strokeDasharray="3 3" />
                    <XAxis dataKey="hour" fontSize={11} />
                    <YAxis fontSize={11} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" radius={[8, 8, 0, 0]} fill="oklch(0.78 0.14 175)" />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>
          </div>
        </>
      )}
    </AdminShell>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
  small,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string | number;
  tone?: "primary" | "accent";
  small?: boolean;
}) {
  return (
    <div className="glass-panel rounded-2xl p-5 shadow-card">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {label}
        </span>
        <div
          className={
            "flex h-9 w-9 items-center justify-center rounded-xl " +
            (tone === "accent"
              ? "bg-accent/20 text-accent-foreground"
              : tone === "primary"
                ? "gradient-primary text-primary-foreground shadow-elegant"
                : "bg-secondary text-secondary-foreground")
          }
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div
        className={
          "mt-3 font-display font-bold text-foreground " +
          (small ? "text-sm leading-tight" : "text-3xl")
        }
      >
        {value}
      </div>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass-panel rounded-2xl p-5 shadow-card">
      <h3 className="mb-4 font-display text-lg font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
      Sem dados ainda.
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-2xl bg-card/60" />
      ))}
    </div>
  );
}
