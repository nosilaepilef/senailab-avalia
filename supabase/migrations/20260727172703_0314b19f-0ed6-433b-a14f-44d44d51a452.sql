
CREATE OR REPLACE FUNCTION public.generate_url_safe_token()
RETURNS text
LANGUAGE sql
VOLATILE
AS $$
  SELECT translate(encode(extensions.gen_random_bytes(9), 'base64'), '+/=', '-_');
$$;

ALTER TABLE public.projects
  ALTER COLUMN public_token SET DEFAULT public.generate_url_safe_token();

UPDATE public.projects
SET public_token = public.generate_url_safe_token()
WHERE public_token ~ '[/+=]';
