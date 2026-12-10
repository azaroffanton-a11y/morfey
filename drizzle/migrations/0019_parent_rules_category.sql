CREATE OR REPLACE FUNCTION public.mutate_knowledge(p_key text, p_category text, p_text text, p_deleted boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF length(p_key) NOT BETWEEN 1 AND 200 OR length(trim(p_text)) NOT BETWEEN 1 AND 300 OR p_category NOT IN ('fact','interest','rule','character','location','artifact') THEN RAISE EXCEPTION 'INVALID_TAG'; END IF;
 IF p_category='rule' AND p_key LIKE 'child:%' THEN RAISE EXCEPTION 'INVALID_TAG'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 IF EXISTS(SELECT 1 FROM public.generation_jobs WHERE user_id=u AND status='running') THEN RAISE EXCEPTION 'ALREADY_RUNNING'; END IF;
 IF p_key='child:name' THEN
  IF p_deleted OR length(trim(p_text))>30 THEN RAISE EXCEPTION 'INVALID_NAME'; END IF;
  UPDATE public.child_profiles SET data=jsonb_set(data,'{name}',to_jsonb(trim(p_text))),revision=revision+1 WHERE user_id=u;
 ELSIF p_key='child:age' THEN
  IF p_deleted OR p_text !~ '^([2-9]|1[0-2])$' THEN RAISE EXCEPTION 'INVALID_AGE'; END IF;
  UPDATE public.child_profiles SET data=jsonb_set(data,'{age}',to_jsonb(p_text::integer)),revision=revision+1 WHERE user_id=u;
 END IF;
 INSERT INTO public.knowledge_tags(user_id,key,category,text,deleted) VALUES(u,p_key,p_category,trim(p_text),p_deleted) ON CONFLICT(user_id,key) DO UPDATE SET text=EXCLUDED.text,deleted=EXCLUDED.deleted,category=EXCLUDED.category,updated_at=now();
END $function$;