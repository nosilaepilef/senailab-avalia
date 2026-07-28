import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  FolderKanban,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  QrCode,
  Search,
  Trash2,
  Users2,
  X,
} from "lucide-react";
import { QRManageDialog } from "@/components/qr-manage-dialog";
import { TeamShareDialog } from "@/components/team-share-dialog";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const SIGNED_URL_TTL = 60 * 60 * 24 * 365 * 10; // 10 anos
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

export const Route = createFileRoute("/_authenticated/projects")({
  head: () => ({ meta: [{ title: "Projetos — SENAI LAB Avalia" }] }),
  component: ProjectsPage,
});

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
  public_token: string;
  team_token: string;
  short_code: string;
  status: string;
}

function ProjectsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectRow | null>(null);
  const [qrProject, setQrProject] = useState<ProjectRow | null>(null);
  const [teamProject, setTeamProject] = useState<ProjectRow | null>(null);
  const [q, setQ] = useState("");
  const [eventFilter, setEventFilter] = useState<string>("all");

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as ProjectRow[];
    },
  });

  const { data: events = [] } = useQuery({
    queryKey: ["events-lite"],
    queryFn: async () => {
      const { data } = await supabase.from("events").select("id, name").order("created_at");
      return data ?? [];
    },
  });

  const filtered = useMemo(() => {
    const term = q.toLowerCase().trim();
    return projects.filter((p) => {
      if (eventFilter !== "all" && p.event_id !== eventFilter) return false;
      if (!term) return true;
      return (
        p.name.toLowerCase().includes(term) ||
        (p.team_name?.toLowerCase().includes(term) ?? false) ||
        (p.category?.toLowerCase().includes(term) ?? false)
      );
    });
  }, [projects, q, eventFilter]);

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("projects").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Projeto removido");
      qc.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao remover"),
  });

  return (
    <AdminShell title="Projetos">
      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Pesquisar projetos..."
              className="pl-9"
            />
          </div>
          <Select value={eventFilter} onValueChange={setEventFilter}>
            <SelectTrigger className="w-full sm:w-56">
              <SelectValue placeholder="Filtrar por evento" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os eventos</SelectItem>
              {events.map((ev) => (
                <SelectItem key={ev.id} value={ev.id}>
                  {ev.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="gradient-primary text-primary-foreground shadow-elegant hover:opacity-90">
              <Plus className="mr-2 h-4 w-4" /> Novo projeto
            </Button>
          </DialogTrigger>
          <ProjectDialogContent events={events} onClose={() => setOpen(false)} />
        </Dialog>
      </div>

      {isLoading ? (
        <div className="h-64 animate-pulse rounded-2xl bg-card/60" />
      ) : filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center shadow-card">
          <FolderKanban className="mx-auto h-10 w-10 text-muted-foreground" />
          <h3 className="mt-3 font-display text-lg font-semibold">Nenhum projeto</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Cadastre o primeiro projeto para gerar QR Code.
          </p>
        </div>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => (
            <article
              key={p.id}
              className="group overflow-hidden rounded-2xl border border-border/70 bg-card shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-elegant"
            >
              {p.image_url && (
                <div className="relative aspect-[16/7] overflow-hidden bg-secondary">
                  <img
                    src={p.image_url}
                    alt=""
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-foreground/15 to-transparent" />
                  <span className="absolute right-4 top-4 max-w-32 rounded-full bg-card/90 px-2.5 py-1 text-center text-[10px] font-bold uppercase leading-3 tracking-wide text-primary shadow-sm backdrop-blur">
                    {p.category || "geral"}
                  </span>
                </div>
              )}

              <div className="flex items-start gap-3 p-5 pb-4">
                {!p.image_url && (
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/20 text-primary">
                    <FolderKanban className="h-5 w-5" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="min-w-0 font-display text-lg font-semibold leading-snug">
                      {p.name}
                    </h3>
                    {!p.image_url && (
                      <span className="max-w-28 shrink-0 rounded-full bg-accent/25 px-2 py-1 text-center text-[10px] font-bold uppercase leading-3 tracking-wide text-primary">
                        {p.category || "geral"}
                      </span>
                    )}
                  </div>

                  <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5 text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Users2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {p.team_name || "Equipe não informada"}
                    </span>
                    <span aria-hidden="true" className="hidden text-border sm:inline">
                      •
                    </span>
                    <span>{p.course || "Curso não informado"}</span>
                  </p>

                  {(p.summary || p.tech_area) && (
                    <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">
                      {p.summary || p.tech_area}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-border/70 bg-secondary/35 px-5 py-3 sm:flex-row sm:items-center">
                <div className="flex flex-1 flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setQrProject(p)}
                    className="h-9 rounded-lg gradient-primary px-3 text-primary-foreground shadow-none hover:opacity-90"
                  >
                    <QrCode className="h-3.5 w-3.5" /> Gerenciar QR Code
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setTeamProject(p)}
                    className="h-9 rounded-lg border-border bg-card px-3 shadow-none hover:bg-secondary"
                  >
                    <Users2 className="h-3.5 w-3.5" /> Gerenciar equipe
                  </Button>
                </div>

                <div className="flex items-center self-end sm:self-auto">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Editar ${p.name}`}
                    title="Editar projeto"
                    onClick={() => setEditing(p)}
                    className="h-9 w-9 rounded-full text-muted-foreground hover:bg-primary/10 hover:text-primary"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remover ${p.name}`}
                    title="Remover projeto"
                    onClick={() => {
                      if (confirm("Remover projeto? Todas as avaliações serão perdidas."))
                        del.mutate(p.id);
                    }}
                    className="h-9 w-9 rounded-full text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        {editing && (
          <ProjectDialogContent
            events={events}
            project={editing}
            onClose={() => setEditing(null)}
          />
        )}
      </Dialog>

      {qrProject && (
        <QRManageDialog
          open={!!qrProject}
          onOpenChange={(o) => !o && setQrProject(null)}
          projectName={qrProject.name}
          eventName={events.find((e) => e.id === qrProject.event_id)?.name ?? null}
          publicToken={qrProject.public_token}
          shortCode={qrProject.short_code}
        />
      )}

      {teamProject && (
        <TeamShareDialog
          open={!!teamProject}
          onOpenChange={(o) => !o && setTeamProject(null)}
          projectName={teamProject.name}
          teamToken={teamProject.team_token}
        />
      )}
    </AdminShell>
  );
}

function ProjectDialogContent({
  events,
  onClose,
  project,
}: {
  events: { id: string; name: string }[];
  onClose: () => void;
  project?: ProjectRow;
}) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    name: project?.name ?? "",
    summary: project?.summary ?? "",
    team_name: project?.team_name ?? "",
    course: project?.course ?? "",
    class_group: project?.class_group ?? "",
    advisor: project?.advisor ?? "",
    category: project?.category ?? "",
    tech_area: project?.tech_area ?? "",
    image_url: project?.image_url ?? "",
    event_id: project?.event_id ?? "",
  });
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(project?.image_url ?? null);
  const [uploading, setUploading] = useState(false);

  function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      toast.error("Formato inválido. Use JPG, PNG ou WEBP.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("Imagem acima de 5 MB.");
      return;
    }
    setPendingFile(file);
    setPreview(URL.createObjectURL(file));
  }

  function removeImage() {
    setPendingFile(null);
    setPreview(null);
    setForm((f) => ({ ...f, image_url: "" }));
  }

  async function uploadImage(file: File): Promise<string> {
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("project-images")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) throw upErr;
    const { data, error: signErr } = await supabase.storage
      .from("project-images")
      .createSignedUrl(path, SIGNED_URL_TTL);
    if (signErr || !data) throw signErr ?? new Error("Falha ao gerar URL");
    return data.signedUrl;
  }

  const save = useMutation({
    mutationFn: async () => {
      let imageUrl = form.image_url;
      if (pendingFile) {
        setUploading(true);
        try {
          imageUrl = await uploadImage(pendingFile);
        } finally {
          setUploading(false);
        }
      }
      const payload: Record<string, unknown> = { ...form, image_url: imageUrl };
      Object.keys(payload).forEach((k) => {
        if (payload[k] === "") payload[k] = null;
      });
      if (project) {
        const { error } = await supabase
          .from("projects")
          .update(payload as never)
          .eq("id", project.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("projects").insert(payload as never);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      toast.success(project ? "Projeto atualizado" : "Projeto criado");
      qc.invalidateQueries({ queryKey: ["projects"] });
      qc.invalidateQueries({ queryKey: ["project-detail"] });
      onClose();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const busy = save.isPending || uploading;

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>{project ? "Editar projeto" : "Novo projeto"}</DialogTitle>
      </DialogHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
        className="space-y-4"
      >
        <F
          label="Nome do projeto *"
          required
          value={form.name}
          on={(v) => setForm({ ...form, name: v })}
        />
        <div>
          <Label>Resumo</Label>
          <Textarea
            rows={3}
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
          />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <F label="Equipe" value={form.team_name} on={(v) => setForm({ ...form, team_name: v })} />
          <F label="Orientador" value={form.advisor} on={(v) => setForm({ ...form, advisor: v })} />
          <F label="Curso" value={form.course} on={(v) => setForm({ ...form, course: v })} />
          <F
            label="Turma"
            value={form.class_group}
            on={(v) => setForm({ ...form, class_group: v })}
          />
          <F
            label="Categoria"
            value={form.category}
            on={(v) => setForm({ ...form, category: v })}
          />
          <F
            label="Área tecnológica"
            value={form.tech_area}
            on={(v) => setForm({ ...form, tech_area: v })}
          />
        </div>

        <div className="space-y-2">
          <Label>Imagem de capa do projeto</Label>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp"
            className="hidden"
            onChange={handleFileSelect}
          />
          {preview ? (
            <div className="relative overflow-hidden rounded-xl border border-border">
              <img src={preview} alt="Prévia" className="h-48 w-full object-cover" />
              <div className="absolute right-2 top-2 flex gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Substituir
                </Button>
                <Button type="button" size="sm" variant="destructive" onClick={removeImage}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-secondary/40 p-8 text-sm text-muted-foreground transition hover:border-primary/60 hover:bg-secondary/60"
            >
              <ImagePlus className="h-8 w-8" />
              <span className="font-medium text-foreground">Selecionar imagem</span>
              <span className="text-xs">JPG, PNG ou WEBP — até 5 MB</span>
            </button>
          )}
        </div>

        <div>
          <Label>Evento</Label>
          <Select value={form.event_id} onValueChange={(v) => setForm({ ...form, event_id: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Selecione um evento (opcional)" />
            </SelectTrigger>
            <SelectContent>
              {events.map((ev) => (
                <SelectItem key={ev.id} value={ev.id}>
                  {ev.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={busy}
            className="gradient-primary text-primary-foreground"
          >
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {project ? "Salvar alterações" : "Criar projeto"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

function F({
  label,
  value,
  on,
  required,
}: {
  label: string;
  value: string;
  on: (v: string) => void;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => on(e.target.value)} required={required} />
    </div>
  );
}
