CREATE FUNCTION public.reset_universe() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid := auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 IF EXISTS(SELECT 1 FROM public.generation_jobs WHERE user_id=u AND status='running') THEN RAISE EXCEPTION 'ALREADY_RUNNING'; END IF;
 DELETE FROM public.story_entities WHERE user_id=u;
 DELETE FROM public.story_scenes WHERE user_id=u;
 DELETE FROM public.stories WHERE user_id=u;
 DELETE FROM public.characters WHERE user_id=u;
 DELETE FROM public.locations WHERE user_id=u;
 DELETE FROM public.artifacts WHERE user_id=u;
 DELETE FROM public.world_memory WHERE user_id=u;
 DELETE FROM public.generation_jobs WHERE user_id=u;
 UPDATE public.generation_cooldowns SET last_generated_at=NULL WHERE user_id=u;
 UPDATE public.child_profiles SET revision=revision+1 WHERE user_id=u;
END $$;
REVOKE ALL ON FUNCTION public.reset_universe() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reset_universe() TO authenticated;