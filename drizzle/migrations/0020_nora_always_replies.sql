CREATE OR REPLACE FUNCTION public.ai_fallback_allowed(_session_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
SELECT EXISTS(SELECT 1 FROM public.chat_sessions s WHERE s.id=_session_id AND s.ended_at IS NULL AND s.answered_at IS NULL AND NOT s.ai_muted AND s.status IN ('queued','ringing'))
  AND COALESCE((SELECT value='true' FROM public.app_settings WHERE key='ai_fallback_enabled'),true)
  AND NOT EXISTS(SELECT 1 FROM public.app_settings WHERE key='ai_fallback_paused' AND value<>'');
$function$;
REVOKE ALL ON FUNCTION public.ai_fallback_allowed(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_fallback_allowed(uuid) TO service_role;