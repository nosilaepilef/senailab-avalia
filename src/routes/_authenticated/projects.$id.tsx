import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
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
import { Button } from "@/components/ui/button";
import { CRITERIA, computeAverage } from "@/lib/eval-config";

export const Route = createFileRoute("/_authenticated/projects/$id")({
  head: () => ({ meta: [{ title: "Detalhe do projeto — SENAI LAB Avalia" }] }),
  component: ProjectDetail,
});

function ProjectDetail() {
  const { id } = Route.useParams();
  const qrRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["project-detail", id],
    queryFn: async () => {
      const [pRes, eRes] = await Promise.all([
        supabase.from("projects").select("*").eq("id", id).maybeSingle(),
        supabase.from("evaluations").select("*").eq("project_id", id).order("created_at", { ascending: false }),
      ]);
      if (pRes.error) throw pRes.error;
      if (eRes.error) throw eRes.error;
      return { project: pRes.data, evaluations: eRes.data ?? [] };
    },
  });

  const project = data?.project;
  const evaluations = data?.evaluations ?? [];

  const stats = useMemo(() => {
    const avgs = evaluations.map((e) => computeAverage(e as unknown as Record<string, number>));
    const global = avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : 0;
    const max = avgs.length ? Math.max(...avgs) : 0;
    const min = avgs.length ? Math.min(...avgs) : 0;
    const stdev =
      avgs.length > 1
        ? Math.sqrt(avgs.reduce((s, v) => s + (v - global) ** 2, 0) / avgs.length)
        : 0;
    const radar = CRITERIA.map((c) => {
      const vals = evaluations.map((e) => (e as unknown as Record<string, number>)[c.key]).filter((v) => typeof v === "number");
      const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      return { criterion: c.label.split(" ")[0], value: Number(avg.toFixed(2)) };
    });
    return { global, max, min, stdev, radar };
  }, [evaluations]);

  const publicUrl =
    typeof window !== "undefined" && project
      ? `${window.location.origin}/avaliar/${project.public_token}`
      : "";

  function downloadPNG() {
    const canvas = qrRef.current?.querySelector("canvas");
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `qr-${project?.name || "projeto"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function downloadSVG() {
    if (!project) return;
    const svg = document.getElementById("qr-svg");
    if (!svg) return;
    const src = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([src], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `qr-${project.name}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (isLoading) {
    return (
      <AdminShell title="Projeto">
        <div className="h-64 animate-pulse rounded-2xl bg-card/60" />
      </AdminShell>
    );
  }

  if (!project) {
    return (
      <AdminShell title="Projeto">
        <p>Projeto não encontrado.</p>
      </AdminShell>
    );
  }

  return (
    <AdminShell title={project.name}>
      <Link
        to="/projects"
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Voltar para projetos
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* QR + Info */}
        <div className="glass-panel rounded-2xl p-6 shadow-card">
          <h2 className="mb-4 font-display text-lg font-semibold">QR Code do projeto</h2>
          <div ref={qrRef} className="flex flex-col items-center gap-4 rounded-xl bg-white p-6">
            <QRCodeCanvas value={publicUrl} size={200} level="H" includeMargin />
            <svg id="qr-svg" className="hidden">
              <QRCodeCanvas value={publicUrl} size={200} level="H" />
            </svg>
            <p className="text-center text-xs text-muted-foreground break-all">{publicUrl}</p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={downloadPNG} size="sm" className="gradient-primary text-primary-foreground">
              <Download className="mr-1.5 h-4 w-4" /> PNG
            </Button>
            <Button onClick={downloadSVG} size="sm" variant="outline">
              <Download className="mr-1.5 h-4 w-4" /> SVG
            </Button>
            <a
              href={publicUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-input bg-card px-3 py-1.5 text-xs font-medium hover:bg-secondary"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Abrir
            </a>
          </div>
        </div>

        {/* Stats */}
        <div className="glass-panel rounded-2xl p-6 shadow-card lg:col-span-2">
          <h2 className="mb-4 font-display text-lg font-semibold">Resumo</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Avaliações" value={evaluations.length} />
            <Stat label="Média" value={stats.global.toFixed(2)} accent />
            <Stat label="Maior" value={stats.max.toFixed(2)} />
            <Stat label="Menor" value={stats.min.toFixed(2)} />
            <Stat label="Desvio padrão" value={stats.stdev.toFixed(2)} />
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold">Comparativo por critério</h3>
              <ResponsiveContainer width="100%" height={220}>
                <RadarChart data={stats.radar}>
                  <PolarGrid stroke="oklch(0.9 0.01 240)" />
                  <PolarAngleAxis dataKey="criterion" fontSize={10} />
                  <Radar
                    dataKey="value"
                    stroke="oklch(0.36 0.16 258)"
                    fill="oklch(0.55 0.19 250)"
                    fillOpacity={0.4}
                  />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold">Notas por critério</h3>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={stats.radar}>
                  <CartesianGrid stroke="oklch(0.92 0.01 240)" strokeDasharray="3 3" />
                  <XAxis dataKey="criterion" fontSize={10} />
                  <YAxis domain={[0, 10]} fontSize={10} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} fill="oklch(0.78 0.14 175)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Evaluations list */}
      <div className="mt-6 glass-panel rounded-2xl p-6 shadow-card">
        <h2 className="mb-4 font-display text-lg font-semibold">Avaliações recebidas</h2>
        {evaluations.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma avaliação ainda.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-widest text-muted-foreground">
                  <th className="pb-3">Avaliador</th>
                  <th className="pb-3">Instituição</th>
                  <th className="pb-3">Data</th>
                  <th className="pb-3">Média</th>
                  <th className="pb-3">Comentário</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {evaluations.map((e) => {
                  const avg = computeAverage(e as unknown as Record<string, number>);
                  return (
                    <tr key={e.id} className="text-sm">
                      <td className="py-3 font-medium">{e.evaluator_name}</td>
                      <td className="py-3 text-muted-foreground">{e.evaluator_institution}</td>
                      <td className="py-3 text-muted-foreground">
                        {new Date(e.created_at).toLocaleString("pt-BR")}
                      </td>
                      <td className="py-3">
                        <span className="rounded-full gradient-primary px-2.5 py-0.5 text-xs font-bold text-primary-foreground">
                          {avg.toFixed(2)}
                        </span>
                      </td>
                      <td className="max-w-xs py-3 text-xs text-muted-foreground">
                        {e.comment || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}

function Stat({ label, value, accent }: { label: string; value: string | number; accent?: boolean }) {
  return (
    <div className={`rounded-xl p-3 ${accent ? "gradient-primary text-primary-foreground" : "bg-secondary"}`}>
      <div className="text-[10px] font-semibold uppercase tracking-widest opacity-80">{label}</div>
      <div className="mt-1 font-display text-2xl font-bold">{value}</div>
    </div>
  );
}
