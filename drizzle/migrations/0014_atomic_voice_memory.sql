CREATE FUNCTION public.save_voice_memory(p_run uuid, p_tags jsonb, p_context_notes jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u uuid := auth.uid(); note jsonb; caller text;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 SELECT caller_text INTO caller FROM public.child_voice_sessions WHERE id=p_run AND user_id=u AND knowledge_status='running';
 IF NOT FOUND THEN RAISE EXCEPTION 'MISSING_SESSION'; END IF;
 IF p_context_notes IS NULL OR jsonb_typeof(p_context_notes)<>'array' OR jsonb_array_length(p_context_notes)>12 THEN RAISE EXCEPTION 'INVALID_CONTEXT'; END IF;
 FOR note IN SELECT value FROM jsonb_array_elements(p_context_notes) LOOP
  IF jsonb_typeof(note)<>'object' OR jsonb_typeof(note->'text') IS DISTINCT FROM 'string' OR jsonb_typeof(note->'evidence') IS DISTINCT FROM 'string' OR length(trim(note->>'text')) NOT BETWEEN 1 AND 300 OR length(trim(note->>'evidence')) NOT BETWEEN 1 AND 300 OR strpos(caller,note->>'evidence')=0 THEN RAISE EXCEPTION 'INVALID_CONTEXT'; END IF;
 END LOOP;
 PERFORM public.save_voice_knowledge(p_run,p_tags);
 UPDATE public.child_voice_sessions SET context_notes=p_context_notes WHERE id=p_run AND user_id=u;
END;
$$;
REVOKE ALL ON FUNCTION public.save_voice_memory(uuid,jsonb,jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_voice_memory(uuid,jsonb,jsonb) TO authenticated;
