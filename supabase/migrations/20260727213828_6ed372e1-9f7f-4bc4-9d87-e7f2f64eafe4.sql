
-- ============ PROFILES additions ============
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role_title TEXT,
  ADD COLUMN IF NOT EXISTS institution TEXT,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT;

-- ============ PROJECTS additions ============
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS team_token TEXT NOT NULL DEFAULT public.generate_url_safe_token();
CREATE UNIQUE INDEX IF NOT EXISTS projects_team_token_idx ON public.projects(team_token);

-- Ensure existing rows have distinct tokens
UPDATE public.projects SET team_token = public.generate_url_safe_token() WHERE team_token IS NULL OR team_token = '';

-- ============ PROJECT_MEMBERS ============
CREATE TABLE IF NOT EXISTS public.project_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  course TEXT,
  class_group TEXT,
  role TEXT,
  is_leader BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS project_members_one_leader
  ON public.project_members(project_id) WHERE is_leader = true;

GRANT SELECT ON public.project_members TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_members TO authenticated;
GRANT ALL ON public.project_members TO service_role;

ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY project_members_public_read ON public.project_members
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY project_members_admin_insert ON public.project_members
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY project_members_admin_update ON public.project_members
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY project_members_admin_delete ON public.project_members
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER project_members_set_updated_at
  BEFORE UPDATE ON public.project_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ PROJECT_MEDIA ============
CREATE TABLE IF NOT EXISTS public.project_media (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('image','video_file','video_youtube','document')),
  url TEXT NOT NULL,
  filename TEXT,
  mime TEXT,
  size BIGINT,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.project_media TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_media TO authenticated;
GRANT ALL ON public.project_media TO service_role;

ALTER TABLE public.project_media ENABLE ROW LEVEL SECURITY;

CREATE POLICY project_media_public_read ON public.project_media
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY project_media_admin_insert ON public.project_media
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY project_media_admin_update ON public.project_media
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY project_media_admin_delete ON public.project_media
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- ============ AUDIT_LOG ============
CREATE TABLE IF NOT EXISTS public.audit_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  table_name TEXT NOT NULL,
  record_id TEXT,
  action TEXT NOT NULL CHECK (action IN ('INSERT','UPDATE','DELETE')),
  actor_user_id UUID,
  actor_label TEXT,
  old_data JSONB,
  new_data JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_log_created_idx ON public.audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS audit_log_table_idx ON public.audit_log(table_name);

GRANT SELECT ON public.audit_log TO authenticated;
GRANT ALL ON public.audit_log TO service_role;

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY audit_log_admin_read ON public.audit_log
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Generic audit trigger
CREATE OR REPLACE FUNCTION public.log_audit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_label TEXT;
  v_record_id TEXT;
BEGIN
  BEGIN
    v_actor_label := current_setting('app.actor_label', true);
  EXCEPTION WHEN OTHERS THEN v_actor_label := NULL; END;

  IF TG_OP = 'DELETE' THEN
    v_record_id := (to_jsonb(OLD)->>'id');
    INSERT INTO public.audit_log(table_name, record_id, action, actor_user_id, actor_label, old_data, new_data)
    VALUES (TG_TABLE_NAME, v_record_id, 'DELETE', auth.uid(), v_actor_label, to_jsonb(OLD), NULL);
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    v_record_id := (to_jsonb(NEW)->>'id');
    INSERT INTO public.audit_log(table_name, record_id, action, actor_user_id, actor_label, old_data, new_data)
    VALUES (TG_TABLE_NAME, v_record_id, 'UPDATE', auth.uid(), v_actor_label, to_jsonb(OLD), to_jsonb(NEW));
    RETURN NEW;
  ELSE
    v_record_id := (to_jsonb(NEW)->>'id');
    INSERT INTO public.audit_log(table_name, record_id, action, actor_user_id, actor_label, old_data, new_data)
    VALUES (TG_TABLE_NAME, v_record_id, 'INSERT', auth.uid(), v_actor_label, NULL, to_jsonb(NEW));
    RETURN NEW;
  END IF;
END;
$$;

-- Attach triggers
DROP TRIGGER IF EXISTS audit_projects ON public.projects;
CREATE TRIGGER audit_projects AFTER INSERT OR UPDATE OR DELETE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

DROP TRIGGER IF EXISTS audit_events ON public.events;
CREATE TRIGGER audit_events AFTER INSERT OR UPDATE OR DELETE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

DROP TRIGGER IF EXISTS audit_evaluations ON public.evaluations;
CREATE TRIGGER audit_evaluations AFTER INSERT OR UPDATE OR DELETE ON public.evaluations
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

DROP TRIGGER IF EXISTS audit_project_members ON public.project_members;
CREATE TRIGGER audit_project_members AFTER INSERT OR UPDATE OR DELETE ON public.project_members
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

DROP TRIGGER IF EXISTS audit_project_media ON public.project_media;
CREATE TRIGGER audit_project_media AFTER INSERT OR UPDATE OR DELETE ON public.project_media
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();

DROP TRIGGER IF EXISTS audit_user_roles ON public.user_roles;
CREATE TRIGGER audit_user_roles AFTER INSERT OR UPDATE OR DELETE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.log_audit();
