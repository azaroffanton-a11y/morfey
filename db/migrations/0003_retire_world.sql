-- Stories are self-contained: nothing of a fairy-tale universe is stored or read any more,
-- and a story's scenes live inside the story itself. This removes the tables that held the
-- retired universe and the duplicate scene rows, and rewrites the routines that touched them.
-- Routine names and arguments stay the same, so an instance finishing an evening keeps working.

DROP FUNCTION public.write_universe(uuid, jsonb, boolean);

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
 IF p_scope IN ('history','account') THEN DELETE FROM public.parent_chat_messages WHERE user_id=u; DELETE FROM public.parent_chat_turns WHERE user_id=u; DELETE FROM public.child_voice_sessions WHERE user_id=u; UPDATE public.knowledge_tags SET added_at=NULL WHERE user_id=u; END IF;
 IF p_scope IN ('world','account') THEN
  DELETE FROM public.sphere_story_requests WHERE user_id=u;
  DELETE FROM public.story_narration WHERE user_id=u;
  DELETE FROM public.stories WHERE user_id=u;
  DELETE FROM public.generation_jobs WHERE user_id=u;
  UPDATE public.generation_cooldowns SET last_generated_at=NULL WHERE user_id=u;
 END IF;
 IF p_scope='account' THEN DELETE FROM public.knowledge_tags WHERE user_id=u; DELETE FROM public.generation_cooldowns WHERE user_id=u; DELETE FROM public.voice_profiles WHERE user_id=u; DELETE FROM public.child_profiles WHERE user_id=u; END IF;
END $function$;

CREATE OR REPLACE FUNCTION public.reset_universe()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 IF EXISTS(SELECT 1 FROM public.generation_jobs WHERE user_id=u AND status='running') THEN RAISE EXCEPTION 'ALREADY_RUNNING'; END IF;
 DELETE FROM public.stories WHERE user_id=u;
 DELETE FROM public.generation_jobs WHERE user_id=u;
 UPDATE public.generation_cooldowns SET last_generated_at=NULL WHERE user_id=u;
 UPDATE public.child_profiles SET revision=revision+1 WHERE user_id=u;
END $function$;

CREATE OR REPLACE FUNCTION public.read_universe()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE u uuid:=auth.uid(); child jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 SELECT data INTO child FROM public.child_profiles WHERE user_id=u;
 IF child IS NULL THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('child',child,'onboardingComplete',(SELECT onboarding_complete FROM public.child_profiles WHERE user_id=u),'knowledge',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',key,'category',category,'text',text,'deleted',deleted,'source',source,'addedAt',added_at) ORDER BY updated_at) FROM public.knowledge_tags WHERE user_id=u),'[]'::jsonb),'voice',COALESCE((SELECT data FROM public.voice_profiles WHERE user_id=u),'{"status":"none"}'::jsonb),'stories',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.stories WHERE user_id=u),'[]'::jsonb),'lastGeneratedAt',(SELECT last_generated_at FROM public.generation_cooldowns WHERE user_id=u),'job',(SELECT jsonb_build_object('id',id,'status',status,'startedAt',started_at,'error',error) FROM public.generation_jobs WHERE user_id=u ORDER BY started_at DESC LIMIT 1));
END $function$;

CREATE OR REPLACE FUNCTION public.finish_story(p_user uuid, p_job uuid, p_world jsonb, p_story text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE item jsonb;
BEGIN
 IF p_user IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 IF NOT EXISTS(SELECT 1 FROM public.generation_jobs WHERE id=p_job AND user_id=p_user AND status='running') THEN RAISE EXCEPTION 'Invalid job'; END IF;
 IF jsonb_typeof(p_world->'stories') = 'array' THEN
  SELECT value INTO item FROM jsonb_array_elements(p_world->'stories') WHERE value->>'id'=p_story LIMIT 1;
 END IF;
 IF item IS NULL OR jsonb_typeof(item->'scenes') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_STORY'; END IF;
 -- The new story becomes the first one; earlier stories keep their order behind it.
 IF NOT EXISTS(SELECT 1 FROM public.stories WHERE user_id=p_user AND id=p_story) THEN
  UPDATE public.stories SET position=position+1 WHERE user_id=p_user;
 END IF;
 INSERT INTO public.stories(user_id,id,position,data) VALUES(p_user,p_story,0,item)
  ON CONFLICT(user_id,id) DO UPDATE SET data=EXCLUDED.data;
 INSERT INTO public.generation_cooldowns(user_id,last_generated_at) VALUES(p_user,now())
  ON CONFLICT(user_id) DO UPDATE SET last_generated_at=now();
 UPDATE public.generation_jobs SET status='done',story_id=p_story WHERE id=p_job AND user_id=p_user;
END $function$;

DROP TABLE public.story_entities, public.story_scenes, public.characters, public.locations, public.artifacts, public.world_memory;
