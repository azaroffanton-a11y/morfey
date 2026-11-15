CREATE OR REPLACE FUNCTION public.begin_story(p_user uuid,p_cooldown_ms bigint) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE job_id uuid;
BEGIN
 -- Temporarily disabled globally; only the server's current zero-duration policy is accepted.
 IF p_cooldown_ms IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'Invalid cooldown'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 IF EXISTS(SELECT 1 FROM public.generation_jobs WHERE user_id=p_user AND status='running') THEN RAISE EXCEPTION 'ALREADY_RUNNING'; END IF;
 INSERT INTO public.generation_jobs(user_id,status) VALUES(p_user,'running') RETURNING id INTO job_id;
 RETURN job_id;
END $$;
REVOKE ALL ON FUNCTION public.begin_story(uuid,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.begin_story(uuid,bigint) TO service_role;
COMMENT ON FUNCTION public.begin_story(uuid,bigint) IS 'Story cooldown temporarily paused: requires zero milliseconds; per-account concurrency lock remains enforced.';