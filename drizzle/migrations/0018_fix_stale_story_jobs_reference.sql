CREATE OR REPLACE FUNCTION public.begin_story(p_user uuid, p_cooldown_ms bigint)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE job_id uuid;
BEGIN
 -- Temporarily disabled globally; only the server's current zero-duration policy is accepted.
 IF p_cooldown_ms IS DISTINCT FROM 0 THEN RAISE EXCEPTION 'Invalid cooldown'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 -- A worker that died mid-story never reports back: its job is abandoned once it is
 -- older than the longest wait the listener's app allows, so it cannot block the account.
 UPDATE public.sphere_story_requests AS r SET status='error'
  WHERE r.user_id=p_user AND r.status='running'
    AND r.job_id IN (SELECT j.id FROM public.generation_jobs AS j WHERE j.user_id=p_user AND j.status='running' AND j.started_at < now() - interval '6 minutes');
 UPDATE public.generation_jobs AS j SET status='error', error='Создание сказки не завершилось'
  WHERE j.user_id=p_user AND j.status='running' AND j.started_at < now() - interval '6 minutes';
 IF EXISTS(SELECT 1 FROM public.generation_jobs AS j WHERE j.user_id=p_user AND j.status='running') THEN RAISE EXCEPTION 'ALREADY_RUNNING'; END IF;
 INSERT INTO public.generation_jobs(user_id,status) VALUES(p_user,'running') RETURNING id INTO job_id;
 RETURN job_id;
END $function$;