-- 1. Routing rows: admins only (admin ALL policy remains)
DROP POLICY IF EXISTS "Own preferred agents" ON public.client_agent_routes;

-- 2. Arguments always start at score 0
CREATE OR REPLACE FUNCTION public.dilemma_argument_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.score := 0;
    NEW.created_at := now();
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS dilemma_argument_guard ON public.dilemma_arguments;
CREATE TRIGGER dilemma_argument_guard BEFORE INSERT ON public.dilemma_arguments
FOR EACH ROW EXECUTE FUNCTION public.dilemma_argument_guard();

-- 3. Availability only for team members
CREATE OR REPLACE FUNCTION public.set_agent_availability(_agent_user_id uuid, _availability text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE prev text;
BEGIN
  IF _availability NOT IN ('available', 'break', 'offline') THEN
    RAISE EXCEPTION 'invalid availability';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _agent_user_id AND role IN ('staff'::public.app_role, 'admin'::public.app_role)
  ) OR EXISTS (SELECT 1 FROM public.profiles WHERE id = _agent_user_id AND is_blocked) THEN
    RAISE EXCEPTION 'forbidden';
  END IF;

  SELECT availability INTO prev FROM public.agent_presence WHERE user_id = _agent_user_id;

  INSERT INTO public.agent_presence (user_id, status, availability, last_seen_at, online_since)
  VALUES (
    _agent_user_id,
    CASE WHEN _availability = 'offline' THEN 'offline'::public.listener_status ELSE 'online'::public.listener_status END,
    _availability,
    now(),
    CASE WHEN _availability = 'offline' THEN NULL ELSE now() END
  )
  ON CONFLICT (user_id) DO UPDATE SET
    status = CASE WHEN _availability = 'offline' THEN 'offline'::public.listener_status ELSE 'online'::public.listener_status END,
    availability = _availability,
    last_seen_at = now(),
    online_since = CASE
      WHEN _availability = 'offline' THEN NULL
      WHEN public.agent_presence.online_since IS NULL THEN now()
      ELSE public.agent_presence.online_since END;

  IF prev IS DISTINCT FROM _availability THEN
    INSERT INTO public.agent_shift_events (agent_user_id, availability)
    VALUES (_agent_user_id, _availability);
  END IF;
END;
$function$;

UPDATE public.agent_presence a
SET status = 'offline', availability = 'offline', online_since = NULL
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_roles r
  WHERE r.user_id = a.user_id AND r.role IN ('staff'::public.app_role, 'admin'::public.app_role)
);

-- 4. Hide the account link on public profiles
REVOKE SELECT ON public.listeners FROM anon, authenticated;
GRANT SELECT (id, display_name, avatar_key, bio_en, bio_nl, languages, topics_en, topics_nl,
              status, years, is_active, sort_order, created_at, updated_at)
  ON public.listeners TO anon, authenticated;

-- 5. Team notes stay with the chat they were written for
CREATE OR REPLACE FUNCTION public.call_notes_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE me uuid := auth.uid(); owner uuid;
BEGIN
  IF me IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.client_id IS DISTINCT FROM OLD.client_id
       OR NEW.chat_session_id IS DISTINCT FROM OLD.chat_session_id
       OR NEW.call_id IS DISTINCT FROM OLD.call_id
       OR NEW.listener_user_id IS DISTINCT FROM OLD.listener_user_id
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'a note cannot be moved to another customer or chat';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.chat_session_id IS NOT NULL THEN
    SELECT client_id INTO owner FROM public.chat_sessions
    WHERE id = NEW.chat_session_id AND agent_user_id = me;
    IF NOT FOUND THEN RAISE EXCEPTION 'forbidden'; END IF;
    NEW.client_id := owner;
    NEW.call_id := NULL;
  ELSIF NEW.call_id IS NOT NULL THEN
    SELECT client_id INTO owner FROM public.calls
    WHERE id = NEW.call_id AND agent_user_id = me;
    IF NOT FOUND THEN RAISE EXCEPTION 'forbidden'; END IF;
    NEW.client_id := owner;
  ELSE
    NEW.client_id := NULL;
  END IF;
  NEW.created_at := now();
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.call_notes_guard() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS call_notes_guard ON public.call_notes;
CREATE TRIGGER call_notes_guard BEFORE INSERT OR UPDATE ON public.call_notes
FOR EACH ROW EXECUTE FUNCTION public.call_notes_guard();

-- 6. Chat sessions: customer (own) and admins only
DROP POLICY IF EXISTS "Chat sessions visible to participants or admin" ON public.chat_sessions;
CREATE POLICY "Chat sessions visible to customer or admin" ON public.chat_sessions
  FOR SELECT TO authenticated
  USING (auth.uid() = client_id OR public.has_role(auth.uid(), 'admin'::public.app_role));

-- 7. Transactions: own rows only
DROP POLICY IF EXISTS "Own credit history" ON public.credit_transactions;
CREATE POLICY "Own credit history" ON public.credit_transactions
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- 8. Replies follow the visibility of their topic
CREATE OR REPLACE FUNCTION public.community_topic_visible(_parent_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT _parent_id IS NULL
      OR EXISTS (SELECT 1 FROM public.community_posts WHERE id = _parent_id AND is_hidden = false);
$$;
REVOKE ALL ON FUNCTION public.community_topic_visible(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.community_topic_visible(uuid) TO anon, authenticated, service_role;
DROP POLICY IF EXISTS "posts public" ON public.community_posts;
CREATE POLICY "posts public" ON public.community_posts
  FOR SELECT TO anon, authenticated
  USING (is_hidden = false AND public.community_topic_visible(parent_id));

-- 9. One Speed Chat report per person per conversation
CREATE UNIQUE INDEX IF NOT EXISTS speed_reports_match_reporter_key
  ON public.speed_reports (match_id, reporter_id);
CREATE OR REPLACE FUNCTION public.speed_report(_match_id uuid, _reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE m public.speed_matches;
BEGIN
  SELECT * INTO m FROM public.speed_matches WHERE id=_match_id AND auth.uid() IN (user_a,user_b);
  IF m.id IS NULL THEN RAISE EXCEPTION 'not_found'; END IF;
  INSERT INTO public.speed_reports(match_id,reporter_id,reported_id,reason)
  VALUES (_match_id, auth.uid(), CASE WHEN m.user_a = auth.uid() THEN m.user_b ELSE m.user_a END, left(_reason, 300))
  ON CONFLICT (match_id, reporter_id) DO NOTHING;
  UPDATE public.speed_matches SET status='ended', ends_at = least(ends_at, now()) WHERE id=_match_id;
END $function$;

-- 10. Buddy notes unreadable after the connection ends
DROP POLICY IF EXISTS "participants read notes" ON public.buddy_notes;
CREATE POLICY "participants read notes" ON public.buddy_notes
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.buddies b
    WHERE b.id = buddy_notes.buddy_id AND b.status <> 'ended'
      AND (auth.uid() = b.user_a OR auth.uid() = b.user_b)));

-- 11/13. Suspended accounts lose team and admin rights at once
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT CASE
    WHEN current_user IN ('service_role','postgres','supabase_admin')
      OR _user_id = auth.uid()
    THEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
      AND (_role = 'client'::public.app_role
           OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = _user_id AND is_blocked))
    ELSE false
  END;
$function$;

-- 12. Reports no longer hide content on their own; an admin decides
CREATE OR REPLACE FUNCTION public.report_content(_target_type text, _target_id uuid, _reason text, _block boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE me uuid := auth.uid(); other uuid; ex text;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'auth'; END IF;
  IF (SELECT count(*) FROM public.user_reports WHERE reporter_id = me AND created_at > now() - interval '1 hour') >= 20 THEN RAISE EXCEPTION 'slow_down'; END IF;
  IF _target_type = 'community_post' THEN
    SELECT user_id, left(body, 300) INTO other, ex FROM public.community_posts WHERE id = _target_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  ELSIF _target_type = 'speed_chat' THEN
    SELECT CASE WHEN user_a = me THEN user_b ELSE user_a END INTO other FROM public.speed_matches WHERE id = _target_id AND me IN (user_a, user_b);
    IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
    SELECT string_agg(left(body, 120), ' | ' ORDER BY created_at DESC) INTO ex FROM (SELECT body, created_at FROM public.speed_messages WHERE match_id = _target_id AND user_id = other ORDER BY created_at DESC LIMIT 5) s;
    UPDATE public.speed_matches SET status = 'ended', ends_at = least(ends_at, now()) WHERE id = _target_id;
  ELSIF _target_type = 'chat' THEN
    IF NOT EXISTS (SELECT 1 FROM public.chat_sessions WHERE id = _target_id AND client_id = me) THEN RAISE EXCEPTION 'not_found'; END IF;
    other := NULL;
  ELSIF _target_type = 'buddy' THEN
    SELECT CASE WHEN user_a = me THEN user_b ELSE user_a END INTO other FROM public.buddies WHERE id = _target_id AND me IN (user_a, user_b);
    IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
    UPDATE public.buddies SET status = 'ended' WHERE id = _target_id;
  ELSIF _target_type = 'bottle' THEN
    SELECT user_id, left(body, 300) INTO other, ex FROM public.bottles WHERE id = _target_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  ELSE
    RAISE EXCEPTION 'invalid';
  END IF;
  IF other = me THEN RAISE EXCEPTION 'own_content'; END IF;
  INSERT INTO public.user_reports(reporter_id, reported_id, target_type, target_id, reason, excerpt, blocked)
  VALUES (me, other, _target_type, _target_id, left(coalesce(_reason, ''), 300), ex, _block AND other IS NOT NULL);
  IF _block AND other IS NOT NULL THEN
    INSERT INTO public.user_blocks(blocker_id, blocked_id) VALUES (me, other) ON CONFLICT DO NOTHING;
  END IF;
  -- Hiding content is an admin decision (admin_resolve_report); reports never hide on their own.
END $function$;