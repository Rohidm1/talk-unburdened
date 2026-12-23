CREATE OR REPLACE FUNCTION public.vote_argument(_argument_id uuid, _value smallint)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s integer;
BEGIN
  IF auth.uid() IS NULL OR _value NOT IN (-1,1) THEN RAISE EXCEPTION 'invalid'; END IF;
  -- Only people who voted in the argument's dilemma may score its arguments.
  IF NOT EXISTS (
    SELECT 1
    FROM public.dilemma_arguments a
    JOIN public.dilemma_votes v ON v.dilemma_id = a.dilemma_id AND v.user_id = auth.uid()
    WHERE a.id = _argument_id
  ) THEN
    RAISE EXCEPTION 'not_allowed';
  END IF;
  INSERT INTO public.argument_votes(argument_id,user_id,value) VALUES (_argument_id, auth.uid(), _value)
  ON CONFLICT (argument_id,user_id) DO UPDATE SET value = EXCLUDED.value;
  UPDATE public.dilemma_arguments SET score = (SELECT coalesce(sum(value),0) FROM public.argument_votes WHERE argument_id=_argument_id)
  WHERE id=_argument_id RETURNING score INTO s;
  RETURN s;
END $function$;

CREATE OR REPLACE FUNCTION public.community_post_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.body ~* '\m(kill yourself|kys|n[i1]gg|f[a@]gg?ot|retard|cunt)' OR coalesce(NEW.title, '') ~* '\m(kill yourself|kys|n[i1]gg|f[a@]gg?ot|retard|cunt)' THEN RAISE EXCEPTION 'toxic'; END IF;
  NEW.body := public.mask_pii(NEW.body);
  IF NEW.parent_id IS NOT NULL THEN NEW.title := NULL;
  ELSIF NEW.title IS NOT NULL THEN NEW.title := left(public.mask_pii(btrim(NEW.title)), 120);
  END IF;
  NEW.score := 0;
  -- The server sets the time, so the posting limit cannot be dodged with an old date.
  NEW.created_at := now();
  NEW.alias := coalesce((SELECT alias FROM public.profiles WHERE id = NEW.user_id), 'Anonymous');
  IF (SELECT count(*) FROM public.community_posts WHERE user_id = NEW.user_id AND created_at > now() - interval '1 minute') >= 5 THEN
    RAISE EXCEPTION 'slow_down';
  END IF;
  PERFORM public.spend_message_credit(NEW.user_id, CASE WHEN NEW.parent_id IS NULL THEN 'community_post' ELSE 'community_reply' END);
  RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.bottles_daily_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.body ~* '\m(kill yourself|kys|n[i1]gg|f[a@]gg?ot|retard|cunt)' THEN RAISE EXCEPTION 'toxic'; END IF;
  IF (SELECT count(*) FROM public.bottles WHERE user_id = NEW.user_id AND created_at > now() - interval '24 hours') >= 2 THEN
    RAISE EXCEPTION 'daily_limit';
  END IF;
  NEW.body := public.mask_pii(NEW.body);
  NEW.is_hidden := false;
  NEW.echo_count := 0;
  -- The server sets the time, so the daily limit cannot be dodged with an old date.
  NEW.created_at := now();
  PERFORM public.spend_message_credit(NEW.user_id, 'bottle_drop');
  RETURN NEW;
END $function$;

-- Runs as the caller (not SECURITY DEFINER) so current_user is the real database role.
CREATE OR REPLACE FUNCTION public.listeners_guard_protected_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF current_user NOT IN ('service_role', 'postgres', 'supabase_admin')
     AND NOT COALESCE(public.has_role(auth.uid(), 'admin'::public.app_role), false) THEN
    IF NEW.is_active IS DISTINCT FROM OLD.is_active
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.sort_order IS DISTINCT FROM OLD.sort_order THEN
      RAISE EXCEPTION 'listing visibility can only be changed by an admin';
    END IF;
  END IF;
  RETURN NEW;
END $function$;

REVOKE ALL ON FUNCTION public.listeners_guard_protected_columns() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS listeners_guard_protected_columns ON public.listeners;
CREATE TRIGGER listeners_guard_protected_columns
  BEFORE UPDATE ON public.listeners
  FOR EACH ROW EXECUTE FUNCTION public.listeners_guard_protected_columns();