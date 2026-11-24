CREATE OR REPLACE FUNCTION public.save_voice_knowledge(p_run uuid,p_tags jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); tag jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 IF NOT EXISTS(SELECT 1 FROM public.child_voice_sessions WHERE user_id=u AND id=p_run AND knowledge_status='running' AND status<>'active') OR NOT EXISTS(SELECT 1 FROM public.child_profiles WHERE user_id=u) THEN RAISE EXCEPTION 'MISSING_SESSION'; END IF;
 IF jsonb_typeof(p_tags)<>'array' OR jsonb_array_length(p_tags)>12 THEN RAISE EXCEPTION 'INVALID_TAGS'; END IF;
 FOR tag IN SELECT value FROM jsonb_array_elements(p_tags) LOOP
  IF length(trim(tag->>'text')) NOT BETWEEN 1 AND 300 OR tag->>'category' NOT IN ('fact','interest','character','location','artifact') THEN RAISE EXCEPTION 'INVALID_TAG'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.knowledge_tags WHERE user_id=u AND category=tag->>'category' AND lower(text)=lower(trim(tag->>'text'))) THEN
   INSERT INTO public.knowledge_tags(user_id,key,category,text,source) VALUES(u,gen_random_uuid()::text,tag->>'category',trim(tag->>'text'),'voice');
  END IF;
 END LOOP;
 UPDATE public.child_voice_sessions SET knowledge_status='done' WHERE user_id=u AND id=p_run;
END $$;
REVOKE ALL ON FUNCTION public.save_voice_knowledge(uuid,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_voice_knowledge(uuid,jsonb) TO authenticated;