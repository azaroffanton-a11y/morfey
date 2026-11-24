CREATE TABLE public.parent_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  client_id text NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  parts jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_id)
);
GRANT SELECT ON public.parent_chat_messages TO authenticated;
GRANT ALL ON public.parent_chat_messages TO service_role;
ALTER TABLE public.parent_chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY parent_messages_read_own ON public.parent_chat_messages FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE INDEX parent_messages_chronology ON public.parent_chat_messages (user_id, created_at, id);

CREATE TABLE public.parent_chat_turns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  request_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'done', 'error', 'cancelled', 'unknown')),
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  UNIQUE (user_id, request_id)
);
GRANT SELECT ON public.parent_chat_turns TO authenticated;
GRANT ALL ON public.parent_chat_turns TO service_role;
ALTER TABLE public.parent_chat_turns ENABLE ROW LEVEL SECURITY;
CREATE POLICY parent_turns_read_own ON public.parent_chat_turns FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE UNIQUE INDEX parent_one_running_turn ON public.parent_chat_turns (user_id) WHERE status = 'running';

CREATE FUNCTION public.begin_parent_chat(p_request uuid, p_client_id text, p_text text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid := auth.uid(); v_id uuid;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
  IF char_length(trim(p_text)) NOT BETWEEN 1 AND 6000 OR char_length(p_client_id) NOT BETWEEN 1 AND 128 THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text || ':parent-chat', 0));
  IF EXISTS (SELECT 1 FROM public.parent_chat_turns WHERE user_id = v_user AND request_id = p_request) THEN RAISE EXCEPTION 'DUPLICATE_REQUEST'; END IF;
  IF EXISTS (SELECT 1 FROM public.parent_chat_turns WHERE user_id = v_user AND status = 'running' AND created_at < now() - interval '10 minutes') THEN
    UPDATE public.parent_chat_turns SET status = 'unknown', finished_at = now() WHERE user_id = v_user AND status = 'running' AND created_at < now() - interval '10 minutes';
  END IF;
  IF EXISTS (SELECT 1 FROM public.parent_chat_turns WHERE user_id = v_user AND status = 'running') THEN RAISE EXCEPTION 'ALREADY_RUNNING'; END IF;
  INSERT INTO public.parent_chat_turns (user_id, request_id) VALUES (v_user, p_request) RETURNING id INTO v_id;
  INSERT INTO public.parent_chat_messages (user_id, client_id, role, parts) VALUES (v_user, p_client_id, 'user', jsonb_build_array(jsonb_build_object('type', 'text', 'text', trim(p_text)))) ON CONFLICT (user_id, client_id) DO NOTHING;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.begin_parent_chat(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.begin_parent_chat(uuid, text, text) TO authenticated;

CREATE FUNCTION public.finish_parent_chat(p_turn uuid, p_client_id text, p_text text)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid := auth.uid(); v_created timestamptz;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
  IF char_length(trim(p_text)) NOT BETWEEN 1 AND 50000 OR char_length(p_client_id) NOT BETWEEN 1 AND 128 THEN RAISE EXCEPTION 'INVALID_INPUT'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text || ':parent-chat', 0));
  IF NOT EXISTS (SELECT 1 FROM public.parent_chat_turns WHERE id = p_turn AND user_id = v_user AND status = 'running') THEN RAISE EXCEPTION 'TURN_NOT_RUNNING'; END IF;
  INSERT INTO public.parent_chat_messages (user_id, client_id, role, parts) VALUES (v_user, p_client_id, 'assistant', jsonb_build_array(jsonb_build_object('type', 'text', 'text', p_text))) RETURNING created_at INTO v_created;
  UPDATE public.parent_chat_turns SET status = 'done', finished_at = now() WHERE id = p_turn AND user_id = v_user;
  RETURN v_created;
END;
$$;
REVOKE ALL ON FUNCTION public.finish_parent_chat(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finish_parent_chat(uuid, text, text) TO authenticated;

CREATE FUNCTION public.end_parent_chat(p_request uuid, p_status text DEFAULT 'cancelled')
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
  IF p_status NOT IN ('cancelled', 'error', 'unknown') THEN RAISE EXCEPTION 'INVALID_STATUS'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text || ':parent-chat', 0));
  UPDATE public.parent_chat_turns SET status = p_status, finished_at = now() WHERE user_id = auth.uid() AND request_id = p_request AND status = 'running';
END;
$$;
REVOKE ALL ON FUNCTION public.end_parent_chat(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.end_parent_chat(uuid, text) TO authenticated;
