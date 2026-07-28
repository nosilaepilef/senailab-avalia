import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, FileText, Sparkles } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SenaiLogo } from "@/components/senai-logo";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/projeto/$token")({
  head: () => ({
    meta: [
      { title: "Projeto — SENAI LAB Avalia" },
      { name: "description", content: "Página pública do projeto da Feira SENAI LAB." },
    ],
  }),
  component: PublicProject,
});

const YT_RE = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;
function ytId(url: string) {
  return url.match(YT_RE)?.[1] ?? null;
}

interface Media {
  id: string;
  kind: string;
  url: string;
  filename: string | null;
  mime: string | null;
}
interface Member {
  id: string;
  name: string;
  role: string | null;
  is_leader: boolean;
}

function PublicProject() {
  const { token } = Route.useParams();
  const [summaryExpanded, setSummaryExpanded] = useState(false);

  const { data: project, isLoading } = useQuery({
    queryKey: ["public-project-view", token],
    queryFn: async () => {
      const { data } = await supabase
        .from("projects")
        .select(
          "id, name, summary, team_name, course, class_group, advisor, category, tech_area, image_url, public_token, status, events(name)",
        )
        .eq("public_token", token)
        .maybeSingle();
      return data;
    },
  });

  const pid = project?.id;
  const { data: media = [] } = useQuery<Media[]>({
    queryKey: ["public-media", pid],
    enabled: !!pid,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase.from as any)("project_media")
        .select("id, kind, url, filename, mime, sort_order")
        .eq("project_id", pid)
        .order("sort_order", { ascending: true });
      return (data ?? []) as Media[];
    },
  });
  const { data: members = [] } = useQuery<Member[]>({
    queryKey: ["public-members", pid],
    enabled: !!pid,
    queryFn: async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data } = await (supabase.from as any)("project_members")
        .select("id, name, role, is_leader, sort_order")
        .eq("project_id", pid)
        .order("sort_order", { ascending: true });
      return (data ?? []) as Member[];
    },
  });

  if (isLoading) {
    return <div className="flex min-h-screen items-center justify-center">Carregando…</div>;
  }
  if (!project || project.status !== "active") {
    return (
      <div className="flex min-h-screen items-center justify-center gradient-hero px-6 text-center">
        <div>
          <SenaiLogo className="mx-auto mb-6" />
          <h1 className="font-display text-2xl font-semibold">Projeto indisponível</h1>
          <p className="mt-2 text-muted-foreground">Confira o link ou peça ajuda ao organizador.</p>
        </div>
      </div>
    );
  }

  const images = media.filter((m) => m.kind === "image");
  const videos = media.filter((m) => m.kind === "video_file" || m.kind === "video_youtube");
  const docs = media.filter((m) => m.kind === "document");
  const evtName = (project as unknown as { events?: { name?: string } | null }).events?.name;

  return (
    <div className="min-h-screen gradient-hero pb-20">
      <header className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-5 sm:py-5">
        <SenaiLogo />
        {evtName && (
          <span className="rounded-full bg-accent/30 px-3 py-1 text-xs font-medium text-primary">{evtName}</span>
        )}
      </header>

      <main className="mx-auto max-w-3xl space-y-4 px-4 sm:space-y-6 sm:px-5">
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel overflow-hidden rounded-3xl shadow-card"
        >
          {project.image_url && (
            <img src={project.image_url} alt={project.name} className="h-44 w-full object-cover sm:h-64" />
          )}
          <div className="p-4 sm:p-6">
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-accent" />
              <span className="truncate">
                {project.category || "Projeto"} · {project.tech_area || "SENAI LAB"}
              </span>
            </div>
            <h1 className="mt-2 font-display text-lg font-bold leading-snug sm:text-2xl sm:leading-tight lg:text-3xl">
              {project.name}
            </h1>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
              {project.team_name && <Info label="Equipe" value={project.team_name} />}
              {project.advisor && <Info label="Orientador" value={project.advisor} />}
              {project.course && <Info label="Curso" value={project.course} />}
              {project.class_group && <Info label="Turma" value={project.class_group} />}
            </dl>
            <Link to="/avaliar/$token" params={{ token: project.public_token }}>
              <Button className="mt-5 h-12 w-full gradient-primary text-base font-semibold text-primary-foreground shadow-elegant hover:shadow-glow">
                Avaliar este projeto <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            {project.summary && (
              <div className="mt-5 border-t border-border pt-4">
                <p
                  className={
                    summaryExpanded
                      ? "text-sm text-muted-foreground"
                      : "line-clamp-4 text-sm text-muted-foreground"
                  }
                >
                  {project.summary}
                </p>
                <button
                  type="button"
                  onClick={() => setSummaryExpanded((v) => !v)}
                  className="mt-2 text-xs font-semibold text-primary hover:underline"
                >
                  {summaryExpanded ? "Ler menos" : "Ler mais"}
                </button>
              </div>
            )}
          </div>
        </motion.section>

        {videos.length > 0 && (
          <section className="glass-panel space-y-3 rounded-3xl p-6 shadow-card">
            <h2 className="font-display text-lg font-semibold">Vídeo</h2>
            {videos.map((v) => {
              const id = v.kind === "video_youtube" ? ytId(v.url) : null;
              return id ? (
                <div key={v.id} className="aspect-video overflow-hidden rounded-xl bg-black">
                  <iframe
                    src={`https://www.youtube.com/embed/${id}`}
                    title="Vídeo"
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <video key={v.id} src={v.url} controls className="w-full rounded-xl bg-black" />
              );
            })}
          </section>
        )}

        {images.length > 0 && (
          <section className="glass-panel space-y-3 rounded-3xl p-6 shadow-card">
            <h2 className="font-display text-lg font-semibold">Galeria</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {images.map((im) => (
                <a key={im.id} href={im.url} target="_blank" rel="noreferrer" className="block">
                  <img src={im.url} alt={im.filename ?? ""} className="aspect-square w-full rounded-lg object-cover" />
                </a>
              ))}
            </div>
          </section>
        )}

        {docs.length > 0 && (
          <section className="glass-panel space-y-3 rounded-3xl p-6 shadow-card">
            <h2 className="font-display text-lg font-semibold">Materiais</h2>
            <ul className="space-y-2">
              {docs.map((d) => (
                <li key={d.id}>
                  <a
                    href={d.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 rounded-lg border border-border bg-card p-3 text-sm hover:bg-secondary"
                  >
                    <FileText className="h-4 w-4 text-primary" />
                    {d.filename ?? "Arquivo"}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {members.length > 0 && (
          <section className="glass-panel space-y-3 rounded-3xl p-6 shadow-card">
            <h2 className="font-display text-lg font-semibold">Equipe</h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {members.map((m) => (
                <li key={m.id} className="rounded-lg border border-border bg-card p-3 text-sm">
                  <div className="font-medium">
                    {m.name}
                    {m.is_leader && (
                      <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                        LÍDER
                      </span>
                    )}
                  </div>
                  {m.role && <div className="text-xs text-muted-foreground">{m.role}</div>}
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}
