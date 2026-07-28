
CREATE OR REPLACE FUNCTION public.generate_short_code()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text;
  i int;
BEGIN
  result := '';
  FOR i IN 1..6 LOOP
    result := result || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  END LOOP;
  RETURN 'LAB-' || result;
END;
$$;

ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS short_code text;

DO $$
DECLARE
  r record;
  candidate text;
BEGIN
  FOR r IN SELECT id FROM public.projects WHERE short_code IS NULL LOOP
    LOOP
      candidate := public.generate_short_code();
      BEGIN
        UPDATE public.projects SET short_code = candidate WHERE id = r.id;
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        -- try again
      END;
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.projects WHERE short_code = candidate AND id <> r.id);
    END LOOP;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS projects_short_code_key ON public.projects(short_code);
ALTER TABLE public.projects ALTER COLUMN short_code SET NOT NULL;
ALTER TABLE public.projects ALTER COLUMN short_code SET DEFAULT public.generate_short_code();

CREATE OR REPLACE FUNCTION public.projects_ensure_short_code()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  candidate text;
  attempts int := 0;
BEGIN
  IF NEW.short_code IS NULL OR NEW.short_code = '' THEN
    LOOP
      candidate := public.generate_short_code();
      IF NOT EXISTS (SELECT 1 FROM public.projects WHERE short_code = candidate) THEN
        NEW.short_code := candidate;
        EXIT;
      END IF;
      attempts := attempts + 1;
      EXIT WHEN attempts > 10;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS projects_short_code_trigger ON public.projects;
CREATE TRIGGER projects_short_code_trigger
  BEFORE INSERT ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.projects_ensure_short_code();
