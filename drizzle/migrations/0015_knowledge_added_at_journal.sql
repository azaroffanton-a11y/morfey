ALTER TABLE public.knowledge_tags ADD COLUMN added_at timestamptz;
UPDATE public.knowledge_tags SET added_at = updated_at WHERE NOT deleted AND source <> 'introduction';
ALTER TABLE public.knowledge_tags ALTER COLUMN added_at SET DEFAULT now();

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
 RETURN jsonb_build_object('child',child,'onboardingComplete',(SELECT onboarding_complete FROM public.child_profiles WHERE user_id=u),'knowledge',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',key,'category',category,'text',text,'deleted',deleted,'source',source,'addedAt',added_at) ORDER BY updated_at) FROM public.knowledge_tags WHERE user_id=u),'[]'::jsonb),'voice',COALESCE((SELECT data FROM public.voice_profiles WHERE user_id=u),'{"status":"none"}'::jsonb),'stories',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.stories WHERE user_id=u),'[]'::jsonb),'characters',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.characters WHERE user_id=u),'[]'::jsonb),'locations',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.locations WHERE user_id=u),'[]'::jsonb),'artifacts',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.artifacts WHERE user_id=u),'[]'::jsonb),'memory',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.world_memory WHERE user_id=u),'[]'::jsonb),'lastGeneratedAt',(SELECT last_generated_at FROM public.generation_cooldowns WHERE user_id=u),'job',(SELECT jsonb_build_object('id',id,'status',status,'startedAt',started_at,'error',error) FROM public.generation_jobs WHERE user_id=u ORDER BY started_at DESC LIMIT 1));
END $function$;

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
  DELETE FROM public.story_entities WHERE user_id=u;
  DELETE FROM public.story_scenes WHERE user_id=u;
  DELETE FROM public.stories WHERE user_id=u;
  DELETE FROM public.characters WHERE user_id=u;
  DELETE FROM public.locations WHERE user_id=u;
  DELETE FROM public.artifacts WHERE user_id=u;
  DELETE FROM public.world_memory WHERE user_id=u;
  DELETE FROM public.generation_jobs WHERE user_id=u;
  DELETE FROM public.knowledge_tags WHERE user_id=u AND category IN ('character','location','artifact');
  UPDATE public.generation_cooldowns SET last_generated_at=NULL WHERE user_id=u;
 END IF;
 IF p_scope='account' THEN DELETE FROM public.knowledge_tags WHERE user_id=u; DELETE FROM public.generation_cooldowns WHERE user_id=u; DELETE FROM public.voice_profiles WHERE user_id=u; DELETE FROM public.child_profiles WHERE user_id=u; END IF;
END $function$;