CREATE OR REPLACE FUNCTION public.spend_message_credit(_user_id uuid, _kind text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE p public.profiles%ROWTYPE;
BEGIN
  -- The platform is free: nothing is deducted. Only the hold check and the usage counter remain.
  IF _user_id IS NULL THEN RAISE EXCEPTION 'auth'; END IF;
  SELECT * INTO p FROM public.profiles WHERE id = _user_id FOR UPDATE;
  IF NOT FOUND OR p.is_blocked THEN RAISE EXCEPTION 'blocked'; END IF;
  UPDATE public.profiles SET sent_message_count = sent_message_count + 1 WHERE id = _user_id;
  RETURN 0;
END;
$function$;

CREATE OR REPLACE FUNCTION public.send_metered_chat_message(_user_id uuid, _session_id uuid, _body text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s public.chat_sessions%ROWTYPE; p public.profiles%ROWTYPE; r text;
BEGIN
 -- The platform is free: messages are unlimited and nothing is deducted.
 IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = _user_id AND email_confirmed_at IS NOT NULL AND is_anonymous IS NOT TRUE) THEN
  RETURN jsonb_build_object('ok', false, 'reason', 'unverified');
 END IF;
 IF length(trim(_body)) < 1 OR length(_body) > 2000 THEN RAISE EXCEPTION 'Invalid message'; END IF;
 SELECT * INTO s FROM public.chat_sessions WHERE id = _session_id FOR UPDATE;
 IF NOT FOUND OR s.ended_at IS NOT NULL OR s.status NOT IN ('ringing','queued','active') THEN
  RETURN jsonb_build_object('ok', false, 'reason', 'closed');
 END IF;
 IF s.client_id = _user_id THEN r := 'client'; ELSIF s.agent_user_id = _user_id THEN r := 'agent'; ELSE
  RETURN jsonb_build_object('ok', false, 'reason', 'forbidden');
 END IF;
 SELECT * INTO p FROM public.profiles WHERE id = _user_id FOR UPDATE;
 IF NOT FOUND OR p.is_blocked THEN RETURN jsonb_build_object('ok', false, 'reason', 'blocked'); END IF;
 IF r = 'client' THEN
  UPDATE public.profiles SET sent_message_count = sent_message_count + 1 WHERE id = _user_id;
 END IF;
 INSERT INTO public.chat_messages(session_id, sender_role, sender_user_id, body) VALUES (_session_id, r, _user_id, trim(_body));
 RETURN jsonb_build_object('ok', true, 'reason', null);
END;
$function$;

CREATE OR REPLACE FUNCTION public.spend_chat_credit(_user_id uuid, _session_id uuid)
 RETURNS TABLE(ok boolean, free_left integer, paid_left integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE p public.profiles%ROWTYPE;
BEGIN
  -- The platform is free: nothing is deducted.
  SELECT * INTO p FROM public.profiles WHERE id = _user_id;
  IF NOT FOUND OR p.is_blocked THEN
    RETURN QUERY SELECT false, 0, 0; RETURN;
  END IF;
  RETURN QUERY SELECT true, p.free_credits, p.chat_credits;
END;
$function$;