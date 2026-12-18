-- Every write below derives its owner from auth.uid(); no service-role client is needed.

DROP FUNCTION public.update_voice_dialogue(uuid, text, text, double precision, boolean);
CREATE FUNCTION public.update_voice_dialogue(p_run uuid, p_text text, p_status text DEFAULT 'active'::text, p_seconds double precision DEFAULT NULL::double precision, p_finalized boolean DEFAULT false, p_transcript jsonb DEFAULT NULL::jsonb, p_opening_interest text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF p_status NOT IN ('active','closed','interrupted') OR length(p_text) > 100000 OR p_seconds < 0 OR p_seconds > 7200 THEN RAISE EXCEPTION 'INVALID_VOICE_DATA'; END IF;
  IF p_transcript IS NOT NULL AND (jsonb_typeof(p_transcript) <> 'array' OR length(p_transcript::text) > 1000000) THEN RAISE EXCEPTION 'INVALID_VOICE_DATA'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text || ':voice',0));
  UPDATE public.child_voice_sessions SET caller_text = p_text, status = p_status, updated_at = now(), seconds = COALESCE(p_seconds, seconds), finalized = finalized OR p_finalized,
    transcript = COALESCE(p_transcript, transcript),
    opening_interest = COALESCE(left(NULLIF(p_opening_interest, ''), 300), opening_interest)
  WHERE id = p_run AND user_id = v_user AND (status = 'active' OR p_status <> 'active');
  IF NOT FOUND THEN RAISE EXCEPTION 'VOICE_NOT_ACTIVE'; END IF;
END;
$function$;

CREATE FUNCTION public.request_sphere_story(p_run uuid, p_confirmed_text text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); v_status text;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF p_confirmed_text IS NULL OR char_length(p_confirmed_text) NOT BETWEEN 1 AND 200000 THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.child_voice_sessions WHERE id=p_run AND user_id=u) THEN RAISE EXCEPTION 'MISSING_SESSION'; END IF;
 INSERT INTO public.sphere_story_requests(id,user_id,confirmed_text) VALUES(p_run,u,p_confirmed_text) ON CONFLICT(id) DO NOTHING;
 SELECT status INTO v_status FROM public.sphere_story_requests WHERE id=p_run AND user_id=u;
 RETURN v_status;
END $function$;

CREATE FUNCTION public.claim_voice_knowledge(p_run uuid, p_before_story boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid(); v_transcript jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 UPDATE public.child_voice_sessions SET knowledge_status='running'
  WHERE user_id=u AND id=p_run AND knowledge_status='pending' AND (COALESCE(p_before_story,false) OR status<>'active')
  RETURNING transcript INTO v_transcript;
 RETURN v_transcript;
END $function$;

CREATE FUNCTION public.finish_voice_knowledge(p_run uuid, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF p_status IS NULL OR p_status NOT IN ('done','error') THEN RAISE EXCEPTION 'INVALID_STATUS'; END IF;
 UPDATE public.child_voice_sessions SET knowledge_status=p_status WHERE user_id=u AND id=p_run AND knowledge_status='running';
END $function$;

CREATE OR REPLACE FUNCTION public.begin_story(p_user uuid, p_cooldown_ms bigint)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE job_id uuid;
BEGIN
 IF p_user IS DISTINCT FROM auth.uid() AND COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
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

CREATE OR REPLACE FUNCTION public.claim_sphere_story(p_user uuid, p_request uuid, p_cooldown_ms bigint)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE req public.sphere_story_requests; job uuid;
BEGIN
 IF p_user IS DISTINCT FROM auth.uid() AND COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 SELECT * INTO req FROM public.sphere_story_requests WHERE id=p_request AND user_id=p_user FOR UPDATE;
 IF req.id IS NULL THEN RAISE EXCEPTION 'MISSING_REQUEST'; END IF;
 IF req.status <> 'pending' THEN RETURN NULL; END IF;
 job := public.begin_story(p_user,p_cooldown_ms);
 UPDATE public.sphere_story_requests SET status='running',job_id=job WHERE id=p_request AND user_id=p_user;
 RETURN job;
END $function$;

CREATE OR REPLACE FUNCTION public.finish_story(p_user uuid, p_job uuid, p_world jsonb, p_story text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF p_user IS DISTINCT FROM auth.uid() AND COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 IF NOT EXISTS(SELECT 1 FROM public.generation_jobs WHERE id=p_job AND user_id=p_user AND status='running') THEN RAISE EXCEPTION 'Invalid job'; END IF;
 p_world:=jsonb_set(p_world,'{child}',(SELECT data FROM public.child_profiles WHERE user_id=p_user));
 p_world:=jsonb_set(p_world,'{voice}',(SELECT data FROM public.voice_profiles WHERE user_id=p_user));
 PERFORM public.write_universe(p_user,p_world,false);
 UPDATE public.generation_cooldowns SET last_generated_at=now() WHERE user_id=p_user;
 UPDATE public.generation_jobs SET status='done',story_id=p_story WHERE id=p_job AND user_id=p_user;
END $function$;

CREATE OR REPLACE FUNCTION public.finish_sphere_story_with_narration(p_user uuid, p_request uuid, p_job uuid, p_world jsonb, p_story text, p_audio_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF p_user IS DISTINCT FROM auth.uid() AND COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF p_audio_status IS NULL OR p_audio_status NOT IN ('ready','error','unknown') THEN RAISE EXCEPTION 'INVALID_AUDIO_STATUS'; END IF;
 PERFORM public.finish_sphere_story(p_user,p_request,p_job,p_world,p_story);
 INSERT INTO public.story_narration(user_id,story_id,scene,status,path)
 VALUES(p_user,p_story,0,p_audio_status,CASE WHEN p_audio_status='ready' THEN p_user::text || '/' || p_job::text || '/0.mp3' ELSE NULL END);
END $function$;

CREATE FUNCTION public.fail_story(p_job uuid, p_request uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 IF p_request IS NOT NULL THEN
  UPDATE public.sphere_story_requests SET status='error' WHERE id=p_request AND user_id=u AND status='running';
 END IF;
 UPDATE public.generation_jobs SET status='error', error='Создание сказки не завершилось' WHERE id=p_job AND user_id=u AND status='running';
END $function$;

CREATE FUNCTION public.claim_story_narration(p_story text, p_scene integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 INSERT INTO public.story_narration(user_id,story_id,scene,status) VALUES(u,p_story,p_scene,'generating') ON CONFLICT(user_id,story_id,scene) DO NOTHING;
 RETURN FOUND;
END $function$;

CREATE FUNCTION public.finish_story_narration(p_story text, p_scene integer, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF p_status IS NULL OR p_status NOT IN ('ready','error','unknown') THEN RAISE EXCEPTION 'INVALID_AUDIO_STATUS'; END IF;
 UPDATE public.story_narration SET status=p_status,
  path=CASE WHEN p_status='ready' THEN u::text || '/' || p_story || '/' || p_scene::text || '.mp3' ELSE path END
  WHERE user_id=u AND story_id=p_story AND scene=p_scene AND status='generating';
END $function$;

-- Removes only the caller's own sign-in, and only after their data has been cleared.
CREATE FUNCTION public.delete_own_account()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF EXISTS(SELECT 1 FROM public.child_profiles WHERE user_id=u) THEN RAISE EXCEPTION 'DATA_REMAINS'; END IF;
 DELETE FROM auth.users WHERE id=u;
END $function$;

REVOKE ALL ON FUNCTION public.update_voice_dialogue(uuid, text, text, double precision, boolean, jsonb, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.request_sphere_story(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_voice_knowledge(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.finish_voice_knowledge(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.begin_story(uuid, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_sphere_story(uuid, uuid, bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.finish_story(uuid, uuid, jsonb, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.finish_sphere_story_with_narration(uuid, uuid, uuid, jsonb, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fail_story(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_story_narration(text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.finish_story_narration(text, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_own_account() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.update_voice_dialogue(uuid, text, text, double precision, boolean, jsonb, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.request_sphere_story(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_voice_knowledge(uuid, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.finish_voice_knowledge(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.begin_story(uuid, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_sphere_story(uuid, uuid, bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.finish_story(uuid, uuid, jsonb, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.finish_sphere_story_with_narration(uuid, uuid, uuid, jsonb, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fail_story(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.claim_story_narration(text, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.finish_story_narration(text, integer, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated, service_role;

-- Narration files: an account writes and removes recordings only under its own prefix.
CREATE POLICY sphere_audio_write ON storage.objects FOR INSERT TO authenticated
 WITH CHECK (bucket_id = 'sphere-narration' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY sphere_audio_delete ON storage.objects FOR DELETE TO authenticated
 USING (bucket_id = 'sphere-narration' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);