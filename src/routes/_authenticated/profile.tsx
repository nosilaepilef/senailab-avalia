import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ImagePlus, Loader2, Save, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const SIGNED_URL_TTL = 60 * 60 * 24 * 365 * 10;
const AVATAR_MAX = 5 * 1024 * 1024;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Meu perfil — SENAI LAB Avalia" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const { data: session } = useQuery({
    queryKey: ["session"],
    queryFn: async () => (await supabase.auth.getUser()).data.user,
  });

  const { data: profile } = useQuery({
    queryKey: ["my-profile", session?.id],
    enabled: !!session?.id,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", session!.id).maybeSingle();
      return data as Record<string, unknown> | null;
    },
  });

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [institution, setInstitution] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName((profile.full_name as string) ?? "");
      setRoleTitle((profile.role_title as string) ?? "");
      setInstitution((profile.institution as string) ?? "");
      setAvatarUrl((profile.avatar_url as string) ?? null);
    }
    if (session) setEmail(session.email ?? "");
  }, [profile, session]);

  const initials = (fullName || email || "?")
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  async function handleAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !session) return;
    if (!AVATAR_TYPES.includes(file.type)) return toast.error("Use JPG, PNG ou WEBP.");
    if (file.size > AVATAR_MAX) return toast.error("Imagem acima de 5 MB.");
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() ?? "jpg";
      const path = `avatars/${session.id}-${crypto.randomUUID()}.${ext}`;
      const { error: up } = await supabase.storage
        .from("project-images")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (up) throw up;
      const { data } = await supabase.storage.from("project-images").createSignedUrl(path, SIGNED_URL_TTL);
      if (!data?.signedUrl) throw new Error("URL não gerada");
      setAvatarUrl(data.signedUrl);
      toast.success("Foto atualizada — clique em Salvar.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro no upload");
    } finally {
      setUploading(false);
    }
  }

  const saveProfile = useMutation({
    mutationFn: async () => {
      if (!session) throw new Error("Sessão inválida");
      const { error: pErr } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim() || null,
          role_title: roleTitle.trim() || null,
          institution: institution.trim() || null,
          avatar_url: avatarUrl,
        } as never)
        .eq("id", session.id);
      if (pErr) throw pErr;
      if (email.trim() && email.trim() !== session.email) {
        const { error: eErr } = await supabase.auth.updateUser({ email: email.trim() });
        if (eErr) throw eErr;
        toast.info("Enviamos um e-mail para confirmar a alteração.");
      }
    },
    onSuccess: () => {
      toast.success("Perfil atualizado");
      qc.invalidateQueries({ queryKey: ["my-profile"] });
      qc.invalidateQueries({ queryKey: ["session"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao salvar"),
  });

  return (
    <AdminShell title="Meu perfil">
      <div className="mx-auto max-w-3xl space-y-6">
        <section className="glass-panel rounded-2xl p-6 shadow-card">
          <div className="flex items-center gap-4">
            <div className="relative">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Avatar"
                  className="h-20 w-20 rounded-full object-cover shadow-elegant"
                />
              ) : (
                <span className="flex h-20 w-20 items-center justify-center rounded-full gradient-primary text-xl font-bold text-primary-foreground shadow-elegant">
                  {initials}
                </span>
              )}
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="absolute -bottom-1 -right-1 rounded-full bg-primary p-1.5 text-primary-foreground shadow-md hover:opacity-90"
                aria-label="Alterar foto"
              >
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImagePlus className="h-3.5 w-3.5" />}
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl(null)}
                  className="absolute -top-1 -right-1 rounded-full bg-destructive p-1 text-destructive-foreground shadow-md"
                  aria-label="Remover foto"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept={AVATAR_TYPES.join(",")}
                className="hidden"
                onChange={handleAvatar}
              />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold">{fullName || "Sem nome"}</h2>
              <p className="text-sm text-muted-foreground">{email}</p>
              {roleTitle && <p className="text-xs text-muted-foreground">{roleTitle}</p>}
            </div>
          </div>

          <form
            className="mt-6 grid gap-4 md:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              saveProfile.mutate();
            }}
          >
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="pf-name">Nome completo</Label>
              <Input id="pf-name" value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={120} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="pf-email">E-mail</Label>
              <Input id="pf-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <p className="text-xs text-muted-foreground">Alterar o e-mail exige confirmação por link.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pf-role">Cargo</Label>
              <Input
                id="pf-role"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="Coordenador, Professor..."
                maxLength={120}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pf-inst">Instituição</Label>
              <Input
                id="pf-inst"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="SENAI LAB"
                maxLength={200}
              />
            </div>

            <div className="md:col-span-2">
              <Button type="submit" disabled={saveProfile.isPending || uploading} className="gradient-primary text-primary-foreground">
                {saveProfile.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Salvar alterações
              </Button>
            </div>
          </form>
        </section>
      </div>
    </AdminShell>
  );
}
