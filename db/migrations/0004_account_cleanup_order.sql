-- Delete tale requests before their voice-session parents when clearing an account.
CREATE OR REPLACE FUNCTION public.clear_account_data(p_scope text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF p_scope NOT IN ('history','world','account') THEN RAISE EXCEPTION 'INVALID_SCOPE'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text || ':parent-chat',0));
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text || ':voice',0));
 IF EXISTS(SELECT 1 FROM public.generation_jobs WHERE user_id=u AND status='running') OR EXISTS(SELECT 1 FROM public.parent_chat_turns WHERE user_id=u AND status='running') OR EXISTS(SELECT 1 FROM public.child_voice_sessions WHERE user_id=u AND status='active' AND updated_at>now()-interval '90 seconds') THEN RAISE EXCEPTION 'ALREADY_RUNNING'; END IF;
 IF p_scope IN ('world','account') THEN
  DELETE FROM public.sphere_story_requests WHERE user_id=u;
  DELETE FROM public.story_narration WHERE user_id=u;
  DELETE FROM public.stories WHERE user_id=u;
  DELETE FROM public.generation_jobs WHERE user_id=u;
  UPDATE public.generation_cooldowns SET last_generated_at=NULL WHERE user_id=u;
 END IF;
 IF p_scope IN ('history','account') THEN DELETE FROM public.parent_chat_messages WHERE user_id=u; DELETE FROM public.parent_chat_turns WHERE user_id=u; DELETE FROM public.child_voice_sessions WHERE user_id=u; UPDATE public.knowledge_tags SET added_at=NULL WHERE user_id=u; END IF;
 IF p_scope='account' THEN DELETE FROM public.knowledge_tags WHERE user_id=u; DELETE FROM public.generation_cooldowns WHERE user_id=u; DELETE FROM public.voice_profiles WHERE user_id=u; DELETE FROM public.child_profiles WHERE user_id=u; END IF;
END $function$;
