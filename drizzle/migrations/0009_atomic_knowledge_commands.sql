ALTER TABLE public.child_voice_sessions ADD COLUMN knowledge_status text NOT NULL DEFAULT 'pending';
CREATE OR REPLACE FUNCTION public.finish_parent_command(p_turn uuid,p_client_id text,p_text text,p_tags jsonb) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); tag jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text || ':parent-chat',0));
 IF NOT EXISTS(SELECT 1 FROM public.parent_chat_turns WHERE user_id=u AND id=p_turn AND status='running') THEN RAISE EXCEPTION 'TURN_NOT_RUNNING'; END IF;
 IF jsonb_typeof(p_tags)<>'array' OR jsonb_array_length(p_tags)>12 THEN RAISE EXCEPTION 'INVALID_TAGS'; END IF;
 FOR tag IN SELECT value FROM jsonb_array_elements(p_tags) LOOP
  PERFORM public.mutate_knowledge(tag->>'key',tag->>'category',tag->>'text',false);
 END LOOP;
 RETURN public.finish_parent_chat(p_turn,p_client_id,p_text);
END $$;
REVOKE ALL ON FUNCTION public.finish_parent_command(uuid,text,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.finish_parent_command(uuid,text,text,jsonb) TO authenticated;