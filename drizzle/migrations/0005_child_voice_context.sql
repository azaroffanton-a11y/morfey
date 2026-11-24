CREATE TABLE public.child_voice_sessions (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  caller_text text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed','interrupted')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  seconds double precision,
  finalized boolean NOT NULL DEFAULT false
);
GRANT SELECT ON public.child_voice_sessions TO authenticated;
GRANT ALL ON public.child_voice_sessions TO service_role;
ALTER TABLE public.child_voice_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY voice_read_own ON public.child_voice_sessions FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE UNIQUE INDEX voice_one_active ON public.child_voice_sessions(user_id) WHERE status = 'active';
CREATE INDEX voice_owner_date ON public.child_voice_sessions(user_id, created_at);
CREATE FUNCTION public.begin_voice_dialogue(p_run uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text || ':voice',0));
  UPDATE public.child_voice_sessions SET status = 'interrupted' WHERE user_id = v_user AND status = 'active' AND updated_at < now() - interval '90 seconds';
  IF EXISTS (SELECT 1 FROM public.child_voice_sessions WHERE user_id = v_user AND status = 'active') THEN RAISE EXCEPTION 'VOICE_ALREADY_RUNNING'; END IF;
  INSERT INTO public.child_voice_sessions(id, user_id) VALUES (p_run, v_user);
END;
$$;
REVOKE ALL ON FUNCTION public.begin_voice_dialogue(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.begin_voice_dialogue(uuid) TO authenticated;
CREATE FUNCTION public.update_voice_dialogue(p_run uuid, p_text text, p_status text DEFAULT 'active', p_seconds double precision DEFAULT NULL, p_finalized boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF p_status NOT IN ('active','closed','interrupted') OR length(p_text) > 100000 OR p_seconds < 0 OR p_seconds > 7200 THEN RAISE EXCEPTION 'INVALID_VOICE_DATA'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text || ':voice',0));
  UPDATE public.child_voice_sessions SET caller_text = p_text, status = p_status, updated_at = now(), seconds = COALESCE(p_seconds, seconds), finalized = finalized OR p_finalized WHERE id = p_run AND user_id = v_user AND (status = 'active' OR p_status <> 'active');
  IF NOT FOUND THEN RAISE EXCEPTION 'VOICE_NOT_ACTIVE'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.update_voice_dialogue(uuid,text,text,double precision,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_voice_dialogue(uuid,text,text,double precision,boolean) TO authenticated;