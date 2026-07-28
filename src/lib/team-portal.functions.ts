import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// All fns are public (no auth). Every fn validates teamToken via supabaseAdmin
// and only exposes/edits allowed fields. Grades and evaluator data are never returned.

const TokenOnly = z.object({ teamToken: z.string().min(8) });

const ProjectPatch = z.object({
  teamToken: z.string().min(8),
  patch: z
    .object({
      summary: z.string().max(4000).nullable().optional(),
      image_url: z.string().url().nullable().optional(),
      team_name: z.string().max(200).nullable().optional(),
      course: z.string().max(200).nullable().optional(),
      class_group: z.string().max(200).nullable().optional(),
    })
    .strict(),
});

const MemberSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().min(1).max(200),
  email: z.string().email().max(200).optional().nullable(),
  phone: z.string().max(60).optional().nullable(),
  course: z.string().max(200).optional().nullable(),
  class_group: z.string().max(200).optional().nullable(),
  role: z.string().max(200).optional().nullable(),
  is_leader: z.boolean().optional().default(false),
  sort_order: z.number().int().optional().default(0),
});

const SaveMembersInput = z.object({
  teamToken: z.string().min(8),
  members: z.array(MemberSchema).max(50),
});

const MediaSchema = z.object({
  teamToken: z.string().min(8),
  kind: z.enum(["image", "video_file", "video_youtube", "document"]),
  url: z.string().url(),
  filename: z.string().max(300).optional().nullable(),
  mime: z.string().max(120).optional().nullable(),
  size: z.number().int().optional().nullable(),
});

const DeleteMediaInput = z.object({
  teamToken: z.string().min(8),
  mediaId: z.string().uuid(),
});

const CreateSignedUploadInput = z.object({
  teamToken: z.string().min(8),
  ext: z.string().max(10),
  contentType: z.string().max(120),
});

async function loadAdminAndProject(teamToken: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: project, error } = await supabaseAdmin
    .from("projects")
    // biome-ignore lint: dynamic column not in generated types yet
    .select("*")
    .eq("team_token" as never, teamToken as never)
    .maybeSingle();
  if (error || !project) throw new Error("Token inválido ou projeto não encontrado.");
  return { supabaseAdmin, project: project as Record<string, unknown> };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const getProjectByTeamToken = createServerFn({ method: "GET" } as any)
  .inputValidator((v: unknown) => TokenOnly.parse(v))
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  .handler(async ({ data }: any): Promise<any> => {
    const { supabaseAdmin, project } = await loadAdminAndProject(data.teamToken);
    const pid = project.id as string;
    const [members, media, event] = await Promise.all([
      supabaseAdmin
        .from("project_members" as never)
        .select("*")
        .eq("project_id" as never, pid as never)
        .order("sort_order" as never, { ascending: true }),
      supabaseAdmin
        .from("project_media" as never)
        .select("*")
        .eq("project_id" as never, pid as never)
        .order("sort_order" as never, { ascending: true }),
      project.event_id
        ? supabaseAdmin.from("events").select("name, event_date, location").eq("id", project.event_id as string).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    return {
      project: {
        id: project.id,
        name: project.name,
        summary: project.summary,
        team_name: project.team_name,
        course: project.course,
        class_group: project.class_group,
        advisor: project.advisor,
        category: project.category,
        tech_area: project.tech_area,
        image_url: project.image_url,
        public_token: project.public_token,
        status: project.status,
      },
      event: event?.data ?? null,
      members: members.data ?? [],
      media: media.data ?? [],
    };
  });

export const updateProjectByTeamToken = createServerFn({ method: "POST" })
  .inputValidator((v: unknown) => ProjectPatch.parse(v))
  .handler(async ({ data }) => {
    const { supabaseAdmin, project } = await loadAdminAndProject(data.teamToken);
    const { error } = await supabaseAdmin
      .from("projects")
      .update(data.patch as never)
      .eq("id", project.id as string);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const saveMembersByTeamToken = createServerFn({ method: "POST" })
  .inputValidator((v) => SaveMembersInput.parse(v))
  .handler(async ({ data }) => {
    const { supabaseAdmin, project } = await loadAdminAndProject(data.teamToken);
    const leaders = data.members.filter((m) => m.is_leader).length;
    if (leaders > 1) throw new Error("Só pode haver um líder por equipe.");
    const pid = project.id as string;
    // Replace strategy: delete missing, upsert provided
    const incomingIds = data.members.filter((m) => m.id).map((m) => m.id as string);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const existing = await supabaseAdmin.from("project_members" as never).select("id").eq("project_id" as never, pid as never);
    const existIds = ((existing.data as { id: string }[] | null) ?? []).map((r) => r.id);
    const toDelete = existIds.filter((id) => !incomingIds.includes(id));
    if (toDelete.length) {
      await supabaseAdmin.from("project_members" as never).delete().in("id" as never, toDelete as never);
    }
    const rows = data.members.map((m, i) => ({ ...m, project_id: pid, sort_order: m.sort_order ?? i }));
    if (rows.length) {
      const { error } = await supabaseAdmin.from("project_members" as never).upsert(rows as never);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const addMediaByTeamToken = createServerFn({ method: "POST" })
  .inputValidator((v) => MediaSchema.parse(v))
  .handler(async ({ data }) => {
    const { supabaseAdmin, project } = await loadAdminAndProject(data.teamToken);
    const { error } = await supabaseAdmin.from("project_media" as never).insert({
      project_id: project.id,
      kind: data.kind,
      url: data.url,
      filename: data.filename,
      mime: data.mime,
      size: data.size,
    } as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteMediaByTeamToken = createServerFn({ method: "POST" })
  .inputValidator((v) => DeleteMediaInput.parse(v))
  .handler(async ({ data }) => {
    const { supabaseAdmin, project } = await loadAdminAndProject(data.teamToken);
    const { error } = await supabaseAdmin
      .from("project_media" as never)
      .delete()
      .eq("id" as never, data.mediaId as never)
      .eq("project_id" as never, project.id as never);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const createSignedUploadByTeamToken = createServerFn({ method: "POST" })
  .inputValidator((v) => CreateSignedUploadInput.parse(v))
  .handler(async ({ data }) => {
    const { supabaseAdmin, project } = await loadAdminAndProject(data.teamToken);
    const path = `projects/${project.id}/media/${crypto.randomUUID()}.${data.ext.replace(/^\.+/, "")}`;
    const { data: signed, error } = await supabaseAdmin.storage
      .from("project-images")
      .createSignedUploadUrl(path);
    if (error || !signed) throw new Error(error?.message ?? "Falha ao criar upload");
    const { data: readUrl } = await supabaseAdmin.storage
      .from("project-images")
      .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
    return {
      uploadUrl: signed.signedUrl,
      token: signed.token,
      path: signed.path,
      readUrl: readUrl?.signedUrl ?? null,
    };
  });
