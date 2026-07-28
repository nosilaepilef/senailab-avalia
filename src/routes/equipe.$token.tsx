import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Plus, Save, Trash2, Upload, Youtube, FileText, Image as ImageIcon, Film } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { SenaiLogo } from "@/components/senai-logo";
import {
  getProjectByTeamToken,
  updateProjectByTeamToken,
  saveMembersByTeamToken,
  addMediaByTeamToken,
  deleteMediaByTeamToken,
  createSignedUploadByTeamToken,
} from "@/lib/team-portal.functions";

export const Route = createFileRoute("/equipe/$token")({
  head: () => ({
    meta: [
      { title: "Portal da Equipe — SENAI LAB Avalia" },
      { name: "description", content: "Complete os dados do projeto para a Feira SENAI LAB." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: TeamPortal,
});

interface Member {
  id?: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  course?: string | null;
  class_group?: string | null;
  role?: string | null;
  is_leader?: boolean;
  sort_order?: number;
}

const YT_RE = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;
function ytId(url: string): string | null {
  const m = url.match(YT_RE);
  return m ? m[1] : null;
}

function TeamPortal() {
  const { token } = Route.useParams();
  const qc = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ["team-portal", token],
    queryFn: () => getProjectByTeamToken({ data: { teamToken: token } }),
    retry: false,
  });

  const [summary, setSummary] = useState("");
  const [teamName, setTeamName] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [ytUrl, setYtUrl] = useState("");

  useEffect(() => {
    if (data) {
      setSummary(data.project.summary ?? "");
      setTeamName(data.project.team_name ?? "");
      setMembers(
        (data.members as Member[]).map((m, i) => ({ ...m, sort_order: m.sort_order ?? i })),
      );
    }
  }, [data]);

  const saveText = useMutation({
    mutationFn: () =>
      updateProjectByTeamToken({
        data: { teamToken: token, patch: { summary: summary || null, team_name: teamName || null } },
      }),
    onSuccess: () => {
      toast.success("Informações salvas");
      qc.invalidateQueries({ queryKey: ["team-portal", token] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const saveMembers = useMutation({
    mutationFn: () =>
      saveMembersByTeamToken({
        data: {
          teamToken: token,
          members: members.map((m, i) => ({
            ...m,
            email: m.email || null,
            phone: m.phone || null,
            course: m.course || null,
            class_group: m.class_group || null,
            role: m.role || null,
            is_leader: !!m.is_leader,
            sort_order: i,
          })),
        },
      }),
    onSuccess: () => {
      toast.success("Integrantes salvos");
      qc.invalidateQueries({ queryKey: ["team-portal", token] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const addYoutube = useMutation({
    mutationFn: async () => {
      const id = ytId(ytUrl);
      if (!id) throw new Error("URL do YouTube inválida");
      await addMediaByTeamToken({
        data: {
          teamToken: token,
          kind: "video_youtube",
          url: `https://www.youtube.com/watch?v=${id}`,
          filename: null,
          mime: null,
          size: null,
        },
      });
    },
    onSuccess: () => {
      setYtUrl("");
      toast.success("Vídeo adicionado");
      qc.invalidateQueries({ queryKey: ["team-portal", token] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const removeMedia = useMutation({
    mutationFn: (id: string) => deleteMediaByTeamToken({ data: { teamToken: token, mediaId: id } }),
    onSuccess: () => {
      toast.success("Removido");
      qc.invalidateQueries({ queryKey: ["team-portal", token] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  async function handleUpload(file: File, kind: "image" | "document" | "video_file") {
    try {
      if (file.size > 25 * 1024 * 1024) throw new Error("Arquivo acima de 25 MB");
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "bin";
      const signed = await createSignedUploadByTeamToken({
        data: { teamToken: token, ext, contentType: file.type || "application/octet-stream" },
      });
      const put = await fetch(signed.uploadUrl, {
        method: "PUT",
        headers: { "content-type": file.type || "application/octet-stream" },
        body: file,
      });
      if (!put.ok) throw new Error("Falha no upload");
      if (!signed.readUrl) throw new Error("URL não gerada");
      await addMediaByTeamToken({
        data: {
          teamToken: token,
          kind,
          url: signed.readUrl,
          filename: file.name,
          mime: file.type || null,
          size: file.size,
        },
      });
      toast.success("Arquivo enviado");
      qc.invalidateQueries({ queryKey: ["team-portal", token] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Erro no upload");
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <div className="glass-panel rounded-2xl p-8 text-center shadow-card">
          <h1 className="font-display text-xl font-semibold">Link inválido</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Este link da equipe não é mais válido. Fale com o organizador.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-secondary/40 py-8">
      <div className="mx-auto max-w-4xl space-y-6 px-4">
        <header className="glass-panel flex flex-col gap-3 rounded-2xl p-6 shadow-card sm:flex-row sm:items-center sm:justify-between">
          <div>
            <SenaiLogo />
            <h1 className="mt-3 font-display text-2xl font-bold">{data.project.name}</h1>
            <p className="text-sm text-muted-foreground">
              {data.event?.name ?? "Portal da Equipe"} · Complete as informações abaixo.
            </p>
          </div>
        </header>

        <section className="glass-panel space-y-4 rounded-2xl p-6 shadow-card">
          <h2 className="font-display text-lg font-semibold">Sobre o projeto</h2>
          <div className="space-y-2">
            <Label>Nome da equipe</Label>
            <Input value={teamName} onChange={(e) => setTeamName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Resumo</Label>
            <Textarea rows={5} value={summary} onChange={(e) => setSummary(e.target.value)} />
          </div>
          <Button onClick={() => saveText.mutate()} disabled={saveText.isPending} className="gradient-primary text-primary-foreground">
            {saveText.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Salvar
          </Button>
        </section>

        <section className="glass-panel space-y-4 rounded-2xl p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Integrantes</h2>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setMembers((prev) => [
                  ...prev,
                  { name: "", email: "", phone: "", course: "", class_group: "", role: "", is_leader: false },
                ])
              }
            >
              <Plus className="mr-1 h-4 w-4" /> Adicionar
            </Button>
          </div>
          {members.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum integrante cadastrado ainda.</p>
          )}
          <div className="space-y-3">
            {members.map((m, i) => (
              <div key={m.id ?? i} className="grid gap-2 rounded-xl border border-border bg-card p-3 md:grid-cols-2">
                <Input placeholder="Nome *" value={m.name} onChange={(e) => setMembers((p) => p.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                <Input placeholder="E-mail" value={m.email ?? ""} onChange={(e) => setMembers((p) => p.map((x, j) => (j === i ? { ...x, email: e.target.value } : x)))} />
                <Input placeholder="Telefone" value={m.phone ?? ""} onChange={(e) => setMembers((p) => p.map((x, j) => (j === i ? { ...x, phone: e.target.value } : x)))} />
                <Input placeholder="Função" value={m.role ?? ""} onChange={(e) => setMembers((p) => p.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)))} />
                <Input placeholder="Curso" value={m.course ?? ""} onChange={(e) => setMembers((p) => p.map((x, j) => (j === i ? { ...x, course: e.target.value } : x)))} />
                <Input placeholder="Turma" value={m.class_group ?? ""} onChange={(e) => setMembers((p) => p.map((x, j) => (j === i ? { ...x, class_group: e.target.value } : x)))} />
                <div className="flex items-center justify-between md:col-span-2">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={!!m.is_leader}
                      onCheckedChange={(v) =>
                        setMembers((p) =>
                          p.map((x, j) => ({ ...x, is_leader: j === i ? !!v : (!!v ? false : x.is_leader) })),
                        )
                      }
                    />
                    Líder da equipe
                  </label>
                  <Button size="sm" variant="ghost" onClick={() => setMembers((p) => p.filter((_, j) => j !== i))}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <Button onClick={() => saveMembers.mutate()} disabled={saveMembers.isPending} className="gradient-primary text-primary-foreground">
            {saveMembers.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Salvar integrantes
          </Button>
        </section>

        <section className="glass-panel space-y-4 rounded-2xl p-6 shadow-card">
          <h2 className="font-display text-lg font-semibold">Materiais e mídias</h2>

          <div className="grid gap-3 sm:grid-cols-3">
            <UploadTile label="Imagem" accept="image/*" icon={ImageIcon} onPick={(f) => handleUpload(f, "image")} />
            <UploadTile label="Vídeo" accept="video/*" icon={Film} onPick={(f) => handleUpload(f, "video_file")} />
            <UploadTile label="Documento" accept=".pdf,.doc,.docx,.ppt,.pptx,.zip" icon={FileText} onPick={(f) => handleUpload(f, "document")} />
          </div>

          <div className="flex gap-2">
            <div className="flex-1">
              <Label>Vídeo do YouTube</Label>
              <div className="mt-1 flex gap-2">
                <Input placeholder="https://youtube.com/watch?v=..." value={ytUrl} onChange={(e) => setYtUrl(e.target.value)} />
                <Button onClick={() => addYoutube.mutate()} disabled={addYoutube.isPending || !ytUrl}>
                  <Youtube className="mr-1 h-4 w-4" /> Adicionar
                </Button>
              </div>
            </div>
          </div>

          <MediaList media={data.media} onDelete={(id) => removeMedia.mutate(id)} />
        </section>

        <p className="pb-8 text-center text-xs text-muted-foreground">
          Máx. 25 MB por arquivo · Arquivos ficam visíveis na página pública do projeto.
        </p>
      </div>
    </div>
  );
}

function UploadTile({
  label,
  accept,
  icon: Icon,
  onPick,
}: {
  label: string;
  accept: string;
  icon: typeof Upload;
  onPick: (file: File) => void;
}) {
  return (
    <label className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-secondary/40 p-4 text-center text-xs transition hover:bg-secondary">
      <Icon className="h-6 w-6 text-primary" />
      <span className="font-medium">{label}</span>
      <span className="text-muted-foreground">Enviar arquivo</span>
      <input
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onPick(f);
        }}
      />
    </label>
  );
}

interface MediaItem {
  id: string;
  kind: string;
  url: string;
  filename: string | null;
  mime: string | null;
}

function MediaList({ media, onDelete }: { media: MediaItem[]; onDelete: (id: string) => void }) {
  if (!media.length) return <p className="text-sm text-muted-foreground">Nenhum material adicionado.</p>;
  return (
    <ul className="space-y-2">
      {media.map((m) => (
        <li key={m.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-primary">
              {labelOf(m.kind)}
            </span>
            <a href={m.url} target="_blank" rel="noreferrer" className="truncate text-sm underline">
              {m.filename ?? m.url}
            </a>
          </div>
          <Button size="sm" variant="ghost" onClick={() => onDelete(m.id)}>
            <Trash2 className="h-4 w-4 text-destructive" />
          </Button>
        </li>
      ))}
    </ul>
  );
}

function labelOf(kind: string) {
  return kind === "video_youtube"
    ? "YouTube"
    : kind === "video_file"
      ? "Vídeo"
      : kind === "document"
        ? "Doc"
        : "Img";
}

export { ytId };
