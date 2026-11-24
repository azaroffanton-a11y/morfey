CREATE TABLE public.sphere_story_requests (
 id uuid PRIMARY KEY REFERENCES public.child_voice_sessions(id),
 user_id uuid NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','saved','error','cancelled')),
 confirmed_text text NOT NULL,
 job_id uuid,
 story_id text,
 finished boolean NOT NULL DEFAULT false,
 scene integer NOT NULL DEFAULT 0,
 elapsed double precision NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.sphere_story_requests TO authenticated;
GRANT ALL ON public.sphere_story_requests TO service_role;
ALTER TABLE public.sphere_story_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY sphere_story_read ON public.sphere_story_requests FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
REVOKE UPDATE ON public.sphere_story_requests FROM authenticated;
GRANT UPDATE(finished,scene,elapsed) ON public.sphere_story_requests TO authenticated;
CREATE POLICY sphere_story_progress ON public.sphere_story_requests FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE INDEX sphere_story_owner_date ON public.sphere_story_requests(user_id,created_at DESC);
CREATE TABLE public.story_narration (
 user_id uuid NOT NULL,
 story_id text NOT NULL,
 scene integer NOT NULL CHECK (scene BETWEEN 0 AND 7),
 status text NOT NULL CHECK (status IN ('generating','ready','error','unknown')),
 path text,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,story_id,scene),
 FOREIGN KEY(user_id,story_id) REFERENCES public.stories(user_id,id) ON DELETE CASCADE
);
GRANT SELECT ON public.story_narration TO authenticated;
GRANT ALL ON public.story_narration TO service_role;
ALTER TABLE public.story_narration ENABLE ROW LEVEL SECURITY;
CREATE POLICY narration_read_own ON public.story_narration FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE FUNCTION public.claim_sphere_story(p_user uuid,p_request uuid,p_cooldown_ms bigint) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE req public.sphere_story_requests; job uuid;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 SELECT * INTO req FROM public.sphere_story_requests WHERE id=p_request AND user_id=p_user FOR UPDATE;
 IF req.id IS NULL THEN RAISE EXCEPTION 'MISSING_REQUEST'; END IF;
 IF req.status <> 'pending' THEN RETURN NULL; END IF;
 job := public.begin_story(p_user,p_cooldown_ms);
 UPDATE public.sphere_story_requests SET status='running',job_id=job WHERE id=p_request AND user_id=p_user;
 RETURN job;
END $$;
REVOKE ALL ON FUNCTION public.claim_sphere_story(uuid,uuid,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_sphere_story(uuid,uuid,bigint) TO service_role;
CREATE FUNCTION public.finish_sphere_story(p_user uuid,p_request uuid,p_job uuid,p_world jsonb,p_story text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 IF NOT EXISTS (SELECT 1 FROM public.sphere_story_requests WHERE id=p_request AND user_id=p_user AND status='running' AND job_id=p_job) THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 PERFORM public.finish_story(p_user,p_job,p_world,p_story);
 UPDATE public.sphere_story_requests SET status='saved',story_id=p_story WHERE id=p_request AND user_id=p_user;
END $$;
REVOKE ALL ON FUNCTION public.finish_sphere_story(uuid,uuid,uuid,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_sphere_story(uuid,uuid,uuid,jsonb,text) TO service_role;
CREATE POLICY sphere_audio_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id='sphere-narration' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text);