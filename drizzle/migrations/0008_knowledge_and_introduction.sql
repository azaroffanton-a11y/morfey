ALTER TABLE public.child_profiles ADD COLUMN onboarding_complete boolean NOT NULL DEFAULT false;
UPDATE public.child_profiles SET onboarding_complete=true WHERE data->>'name' NOT IN ('Малыш','') AND data->>'name' IS NOT NULL;
CREATE TABLE public.knowledge_tags (user_id uuid NOT NULL, key text NOT NULL, category text NOT NULL, text text NOT NULL, deleted boolean NOT NULL DEFAULT false, source text NOT NULL DEFAULT 'parent', updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(user_id,key));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.knowledge_tags TO authenticated;
GRANT ALL ON public.knowledge_tags TO service_role;
ALTER TABLE public.knowledge_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_knowledge ON public.knowledge_tags FOR ALL TO authenticated USING (user_id=auth.uid()) WITH CHECK(user_id=auth.uid());
CREATE OR REPLACE FUNCTION public.complete_introduction(p_name text,p_age integer,p_interests jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); item text;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF length(trim(p_name)) NOT BETWEEN 1 AND 30 OR p_age NOT BETWEEN 2 AND 12 OR jsonb_typeof(p_interests)<>'array' OR jsonb_array_length(p_interests)>30 THEN RAISE EXCEPTION 'INVALID_PROFILE'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 IF EXISTS(SELECT 1 FROM public.child_profiles WHERE user_id=u AND onboarding_complete) THEN RAISE EXCEPTION 'ALREADY_COMPLETED'; END IF;
 FOR item IN SELECT jsonb_array_elements_text(p_interests) LOOP IF length(trim(item)) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'INVALID_INTEREST'; END IF; END LOOP;
 INSERT INTO public.child_profiles(user_id,data,onboarding_complete) VALUES(u,jsonb_build_object('name',trim(p_name),'age',p_age,'character','','hobbies','','favorites',''),true) ON CONFLICT(user_id) DO UPDATE SET data=child_profiles.data || EXCLUDED.data,onboarding_complete=true,revision=child_profiles.revision+1;
 INSERT INTO public.voice_profiles(user_id,data) VALUES(u,'{"status":"none"}'::jsonb) ON CONFLICT(user_id) DO NOTHING;
 INSERT INTO public.generation_cooldowns(user_id,last_generated_at) VALUES(u,NULL) ON CONFLICT(user_id) DO NOTHING;
 FOR item IN SELECT DISTINCT trim(value) FROM jsonb_array_elements_text(p_interests) LOOP INSERT INTO public.knowledge_tags(user_id,key,category,text,source) VALUES(u,gen_random_uuid()::text,'interest',item,'introduction'); END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.complete_introduction(text,integer,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.complete_introduction(text,integer,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.mutate_knowledge(p_key text,p_category text,p_text text,p_deleted boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF length(p_key) NOT BETWEEN 1 AND 200 OR length(trim(p_text)) NOT BETWEEN 1 AND 300 OR p_category NOT IN ('fact','interest','character','location','artifact') THEN RAISE EXCEPTION 'INVALID_TAG'; END IF;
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
END $$;
REVOKE ALL ON FUNCTION public.mutate_knowledge(text,text,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mutate_knowledge(text,text,text,boolean) TO authenticated;
CREATE OR REPLACE FUNCTION public.read_universe() RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); child jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 SELECT data INTO child FROM public.child_profiles WHERE user_id=u;
 IF child IS NULL THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('child',child,'onboardingComplete',(SELECT onboarding_complete FROM public.child_profiles WHERE user_id=u),'knowledge',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',key,'category',category,'text',text,'deleted',deleted,'source',source) ORDER BY updated_at) FROM public.knowledge_tags WHERE user_id=u),'[]'::jsonb),'voice',COALESCE((SELECT data FROM public.voice_profiles WHERE user_id=u),'{"status":"none"}'::jsonb),'stories',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.stories WHERE user_id=u),'[]'::jsonb),'characters',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.characters WHERE user_id=u),'[]'::jsonb),'locations',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.locations WHERE user_id=u),'[]'::jsonb),'artifacts',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.artifacts WHERE user_id=u),'[]'::jsonb),'memory',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.world_memory WHERE user_id=u),'[]'::jsonb),'lastGeneratedAt',(SELECT last_generated_at FROM public.generation_cooldowns WHERE user_id=u),'job',(SELECT jsonb_build_object('id',id,'status',status,'startedAt',started_at,'error',error) FROM public.generation_jobs WHERE user_id=u ORDER BY started_at DESC LIMIT 1));
END $$;
CREATE OR REPLACE FUNCTION public.clear_account_data(p_scope text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF p_scope NOT IN ('history','world','account') THEN RAISE EXCEPTION 'INVALID_SCOPE'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text || ':parent-chat',0));
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text || ':voice',0));
 IF EXISTS(SELECT 1 FROM public.generation_jobs WHERE user_id=u AND status='running') OR EXISTS(SELECT 1 FROM public.parent_chat_turns WHERE user_id=u AND status='running') OR EXISTS(SELECT 1 FROM public.child_voice_sessions WHERE user_id=u AND status='active' AND updated_at>now()-interval '90 seconds') THEN RAISE EXCEPTION 'ALREADY_RUNNING'; END IF;
 IF p_scope IN ('history','account') THEN DELETE FROM public.parent_chat_messages WHERE user_id=u; DELETE FROM public.parent_chat_turns WHERE user_id=u; DELETE FROM public.child_voice_sessions WHERE user_id=u; END IF;
 IF p_scope IN ('world','account') THEN
  DELETE FROM public.sphere_story_requests WHERE user_id=u;
  DELETE FROM public.story_narration WHERE user_id=u;
  DELETE FROM public.story_entities WHERE user_id=u;
  DELETE FROM public.story_scenes WHERE user_id=u;
  DELETE FROM public.stories WHERE user_id=u;
  DELETE FROM public.characters WHERE user_id=u;
  DELETE FROM public.locations WHERE user_id=u;
  DELETE FROM public.artifacts WHERE user_id=u;
  DELETE FROM public.world_memory WHERE user_id=u;
  DELETE FROM public.generation_jobs WHERE user_id=u;
  DELETE FROM public.knowledge_tags WHERE user_id=u AND category IN ('character','location','artifact');
  UPDATE public.generation_cooldowns SET last_generated_at=NULL WHERE user_id=u;
 END IF;
 IF p_scope='account' THEN DELETE FROM public.knowledge_tags WHERE user_id=u; DELETE FROM public.generation_cooldowns WHERE user_id=u; DELETE FROM public.voice_profiles WHERE user_id=u; DELETE FROM public.child_profiles WHERE user_id=u; END IF;
END $$;
REVOKE ALL ON FUNCTION public.clear_account_data(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.clear_account_data(text) TO authenticated;