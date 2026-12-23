CREATE OR REPLACE FUNCTION public.bottles_daily_limit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NEW.body ~* '\m(kill yourself|kys|n[i1]gg|f[a@]gg?ot|retard|cunt)' THEN RAISE EXCEPTION 'toxic'; END IF;
  NEW.body := public.mask_pii(NEW.body);
  NEW.is_hidden := false;
  NEW.echo_count := 0;
  NEW.created_at := now();
  PERFORM public.spend_message_credit(NEW.user_id, 'bottle_drop');
  RETURN NEW;
END $function$;
CREATE OR REPLACE FUNCTION public.community_post_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NEW.body ~* '\m(kill yourself|kys|n[i1]gg|f[a@]gg?ot|retard|cunt)' OR coalesce(NEW.title, '') ~* '\m(kill yourself|kys|n[i1]gg|f[a@]gg?ot|retard|cunt)' THEN RAISE EXCEPTION 'toxic'; END IF;
  NEW.body := public.mask_pii(NEW.body);
  IF NEW.parent_id IS NOT NULL THEN NEW.title := NULL;
  ELSIF NEW.title IS NOT NULL THEN NEW.title := left(public.mask_pii(btrim(NEW.title)), 120);
  END IF;
  NEW.score := 0;
  NEW.created_at := now();
  NEW.alias := coalesce((SELECT alias FROM public.profiles WHERE id = NEW.user_id), 'Anonymous');
  PERFORM public.spend_message_credit(NEW.user_id, CASE WHEN NEW.parent_id IS NULL THEN 'community_post' ELSE 'community_reply' END);
  RETURN NEW;
END $function$;
CREATE OR REPLACE FUNCTION public.speed_join() RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE me uuid := auth.uid(); other uuid; mid uuid;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'auth'; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = me AND is_blocked) THEN RAISE EXCEPTION 'blocked'; END IF;
  SELECT id INTO mid FROM public.speed_matches WHERE status='active' AND ends_at > now() AND me IN (user_a,user_b) LIMIT 1;
  IF mid IS NOT NULL THEN RETURN mid; END IF;
  DELETE FROM public.speed_queue WHERE created_at < now() - interval '2 minutes';
  SELECT q.user_id INTO other FROM public.speed_queue q WHERE q.user_id <> me
    AND NOT EXISTS (SELECT 1 FROM public.speed_reports r WHERE (r.reporter_id=me AND r.reported_id=q.user_id) OR (r.reporter_id=q.user_id AND r.reported_id=me))
    AND NOT EXISTS (SELECT 1 FROM public.user_blocks k WHERE (k.blocker_id=me AND k.blocked_id=q.user_id) OR (k.blocker_id=q.user_id AND k.blocked_id=me))
    ORDER BY q.created_at LIMIT 1 FOR UPDATE SKIP LOCKED;
  IF other IS NULL THEN
    INSERT INTO public.speed_queue(user_id) VALUES (me) ON CONFLICT (user_id) DO UPDATE SET created_at = now();
    RETURN NULL;
  END IF;
  DELETE FROM public.speed_queue WHERE user_id IN (me, other);
  INSERT INTO public.speed_matches(user_a,user_b) VALUES (other, me) RETURNING id INTO mid;
  RETURN mid;
END $function$;