-- Finishing a story writes only that story and its scenes. The payload may hold the whole
-- account (older servers) or just the new story; only the story named by p_story is read.
CREATE OR REPLACE FUNCTION public.finish_story(p_user uuid, p_job uuid, p_world jsonb, p_story text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE item jsonb;
BEGIN
 IF p_user IS DISTINCT FROM auth.uid() AND COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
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
 INSERT INTO public.story_scenes(user_id,story_id,position,data)
  SELECT p_user,p_story,ordinality::integer-1,value FROM jsonb_array_elements(item->'scenes') WITH ORDINALITY
  ON CONFLICT(user_id,story_id,position) DO UPDATE SET data=EXCLUDED.data;
 INSERT INTO public.generation_cooldowns(user_id,last_generated_at) VALUES(p_user,now())
  ON CONFLICT(user_id) DO UPDATE SET last_generated_at=now();
 UPDATE public.generation_jobs SET status='done',story_id=p_story WHERE id=p_job AND user_id=p_user;
END $function$;