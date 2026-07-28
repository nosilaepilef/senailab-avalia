import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CRITERIA, getEvaluatorFingerprint } from "@/lib/eval-config";
import { SenaiLogo } from "@/components/senai-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface ProjectRow {
  id: string;
  name: string;
  summary: string | null;
  team_name: string | null;
  course: string | null;
  class_group: string | null;
  advisor: string | null;
  category: string | null;
  tech_area: string | null;
  image_url: string | null;
  event_id: string | null;
  status: string;
  events?: { name: string | null } | null;
}

export function ProjectEvaluation({ token }: { token: string }) {
  const fingerprint = useMemo(() => getEvaluatorFingerprint(), []);
  const [submitted, setSubmitted] = useState(false);

  const { data: project, isLoading, error } = useQuery({
    queryKey: ["public-project", token],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select(
          "id, name, summary, team_name, course, class_group, advisor, category, tech_area, image_url, event_id, status, events(name)",
        )
        .eq("public_token", token)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as ProjectRow | null;
    },
  });

  const { data: already } = useQuery({
    queryKey: ["already-evaluated", token, fingerprint],
    enabled: !!project && !!fingerprint,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("evaluations")
        .select("id")
        .eq("project_id", project!.id)
        .eq("evaluator_fingerprint", fingerprint)
        .maybeSingle();
      if (error) return null;
      return data;
    },
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center gradient-hero">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !project) {
    return <StatusScreen title="Projeto não encontrado" message="Confira o QR Code ou peça ajuda ao organizador." />;
  }

  if (project.status !== "active") {
    return <StatusScreen title="Projeto indisponível" message="Este projeto não está disponível para avaliação." />;
  }

  if (submitted || already) {
    return <SuccessScreen projectName={project.name} />;
  }

  return <EvaluationForm project={project} fingerprint={fingerprint} onDone={() => setSubmitted(true)} />;
}

function StatusScreen({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center gradient-hero px-6 text-center">
      <div>
        <SenaiLogo className="mx-auto mb-6" />
        <h1 className="font-display text-2xl font-semibold">{title}</h1>
        <p className="mt-2 text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}

function SuccessScreen({ projectName }: { projectName: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center gradient-hero px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="glass-panel max-w-md rounded-3xl p-10 text-center shadow-elegant"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", delay: 0.1 }}
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-success/20 text-success"
        >
          <CheckCircle2 className="h-12 w-12" />
        </motion.div>
        <h1 className="mt-6 font-display text-2xl font-bold">Avaliação enviada!</h1>
        <p className="mt-3 text-muted-foreground">
          Obrigado por avaliar <strong className="text-foreground">{projectName}</strong> e
          contribuir com a Feira de Projetos SENAI LAB.
        </p>
        <div className="mt-6 flex items-center justify-center">
          <SenaiLogo />
        </div>
      </motion.div>
    </div>
  );
}

function EvaluationForm({
  project,
  fingerprint,
  onDone,
}: {
  project: ProjectRow;
  fingerprint: string;
  onDone: () => void;
}) {
  const [name, setName] = useState("");
  const [institution, setInstitution] = useState("");
  const [email, setEmail] = useState("");
  const [comment, setComment] = useState("");
  const [scores, setScores] = useState<Record<string, number | null>>({});
  const [submitting, setSubmitting] = useState(false);

  const allScored = CRITERIA.every((c) => typeof scores[c.key] === "number");
  const canSubmit = name.trim() && institution.trim() && allScored && !submitting;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) {
      toast.error("Preencha nome, instituição e todas as notas.");
      return;
    }
    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        project_id: project.id,
        evaluator_name: name.trim(),
        evaluator_institution: institution.trim(),
        evaluator_email: email.trim() || null,
        comment: comment.trim() || null,
        evaluator_fingerprint: fingerprint,
      };
      for (const c of CRITERIA) payload[c.key] = scores[c.key];
      const { error } = await supabase.from("evaluations").insert(payload as never);
      if (error) {
        if (error.code === "23505") {
          toast.error("Você já avaliou este projeto neste dispositivo.");
          onDone();
          return;
        }
        throw error;
      }
      toast.success("Avaliação enviada!");
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar avaliação");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen gradient-hero pb-20">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-5 py-5">
        <SenaiLogo />
        {project.events?.name && (
          <span className="rounded-full bg-accent/30 px-3 py-1 text-xs font-medium text-primary">
            {project.events.name}
          </span>
        )}
      </header>

      <main className="mx-auto max-w-2xl px-5">
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-panel overflow-hidden rounded-3xl shadow-card"
        >
          {project.image_url && (
            <img
              src={project.image_url}
              alt={project.name}
              className="h-56 w-full object-cover"
            />
          )}
          <div className="p-6">
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              {project.category || "Projeto"} · {project.tech_area || "SENAI LAB"}
            </div>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight">
              {project.name}
            </h1>
            {project.summary && (
              <p className="mt-3 text-sm text-muted-foreground">{project.summary}</p>
            )}
            <dl className="mt-5 grid grid-cols-2 gap-3 text-xs">
              {project.team_name && <Info label="Equipe" value={project.team_name} />}
              {project.advisor && <Info label="Orientador" value={project.advisor} />}
              {project.course && <Info label="Curso" value={project.course} />}
              {project.class_group && <Info label="Turma" value={project.class_group} />}
              {project.category && <Info label="Categoria" value={project.category} />}
              {project.tech_area && <Info label="Área tecnológica" value={project.tech_area} />}
            </dl>
          </div>
        </motion.section>

        <form onSubmit={submit} className="mt-6 space-y-6">
          <section className="glass-panel rounded-3xl p-6 shadow-card">
            <h2 className="font-display text-lg font-semibold">Identificação do avaliador</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="ev-name">Nome *</Label>
                <Input
                  id="ev-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={120}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ev-inst">Instituição *</Label>
                <Input
                  id="ev-inst"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  maxLength={120}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ev-mail">E-mail (opcional)</Label>
                <Input
                  id="ev-mail"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  maxLength={180}
                />
              </div>
            </div>
          </section>

          <section className="glass-panel rounded-3xl p-6 shadow-card">
            <h2 className="font-display text-lg font-semibold">Critérios de avaliação</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Selecione uma nota de 0 a 10 para cada critério.
            </p>
            <div className="mt-6 space-y-6">
              {CRITERIA.map((c) => (
                <CriterionField
                  key={c.key}
                  label={c.label}
                  description={c.description}
                  value={scores[c.key] ?? null}
                  onChange={(v) => setScores((s) => ({ ...s, [c.key]: v }))}
                />
              ))}
            </div>
          </section>

          <section className="glass-panel rounded-3xl p-6 shadow-card">
            <Label htmlFor="ev-comment" className="font-display text-lg font-semibold">
              Comentários (opcional)
            </Label>
            <Textarea
              id="ev-comment"
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, 500))}
              placeholder="Compartilhe pontos fortes e sugestões..."
              rows={4}
              className="mt-3"
            />
            <p className="mt-1 text-right text-xs text-muted-foreground">
              {comment.length}/500
            </p>
          </section>

          <Button
            type="submit"
            disabled={!canSubmit}
            className="h-14 w-full gradient-primary text-lg font-semibold text-primary-foreground shadow-elegant hover:shadow-glow"
          >
            {submitting && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
            Enviar Avaliação
          </Button>
        </form>
      </main>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}

function CriterionField({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: number | null;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <h3 className="font-medium">{label}</h3>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <AnimatePresence mode="popLayout">
          {value !== null && (
            <motion.span
              key={value}
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.5, opacity: 0 }}
              className="rounded-full gradient-primary px-3 py-0.5 text-sm font-bold text-primary-foreground"
            >
              {value}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <div className="mt-3 grid grid-cols-11 gap-1.5">
        {Array.from({ length: 11 }).map((_, i) => {
          const selected = value === i;
          return (
            <button
              key={i}
              type="button"
              onClick={() => onChange(i)}
              className={cn(
                "flex h-11 items-center justify-center rounded-lg text-sm font-semibold transition-all",
                "border",
                selected
                  ? "gradient-primary border-transparent text-primary-foreground shadow-elegant scale-110"
                  : "border-border bg-card hover:border-primary/40 hover:bg-primary/5",
              )}
            >
              {i}
            </button>
          );
        })}
      </div>
    </div>
  );
}
