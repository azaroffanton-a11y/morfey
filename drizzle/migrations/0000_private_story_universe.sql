CREATE TABLE public.child_profiles (user_id uuid PRIMARY KEY, data jsonb NOT NULL, revision bigint NOT NULL DEFAULT 0);
GRANT SELECT ON public.child_profiles TO authenticated;
GRANT ALL ON public.child_profiles TO service_role;
ALTER TABLE public.child_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_child ON public.child_profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.voice_profiles (user_id uuid PRIMARY KEY, data jsonb NOT NULL DEFAULT '{"status":"none"}');
GRANT SELECT ON public.voice_profiles TO authenticated;
GRANT ALL ON public.voice_profiles TO service_role;
ALTER TABLE public.voice_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_voice ON public.voice_profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.stories (user_id uuid NOT NULL, id text NOT NULL, position integer NOT NULL, data jsonb NOT NULL, PRIMARY KEY(user_id,id));
GRANT SELECT ON public.stories TO authenticated;
GRANT ALL ON public.stories TO service_role;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_stories ON public.stories FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.story_scenes (user_id uuid NOT NULL, story_id text NOT NULL, position integer NOT NULL, data jsonb NOT NULL, PRIMARY KEY(user_id,story_id,position), FOREIGN KEY(user_id,story_id) REFERENCES public.stories(user_id,id) ON DELETE CASCADE);
GRANT SELECT ON public.story_scenes TO authenticated;
GRANT ALL ON public.story_scenes TO service_role;
ALTER TABLE public.story_scenes ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_scenes ON public.story_scenes FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.characters (user_id uuid NOT NULL, id text NOT NULL, position integer NOT NULL, data jsonb NOT NULL, PRIMARY KEY(user_id,id));
GRANT SELECT ON public.characters TO authenticated;
GRANT ALL ON public.characters TO service_role;
ALTER TABLE public.characters ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_characters ON public.characters FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.locations (user_id uuid NOT NULL, id text NOT NULL, position integer NOT NULL, data jsonb NOT NULL, PRIMARY KEY(user_id,id));
GRANT SELECT ON public.locations TO authenticated;
GRANT ALL ON public.locations TO service_role;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_locations ON public.locations FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.artifacts (user_id uuid NOT NULL, id text NOT NULL, position integer NOT NULL, data jsonb NOT NULL, PRIMARY KEY(user_id,id));
GRANT SELECT ON public.artifacts TO authenticated;
GRANT ALL ON public.artifacts TO service_role;
ALTER TABLE public.artifacts ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_artifacts ON public.artifacts FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.world_memory (user_id uuid NOT NULL, position integer NOT NULL, data jsonb NOT NULL, PRIMARY KEY(user_id,position));
GRANT SELECT ON public.world_memory TO authenticated;
GRANT ALL ON public.world_memory TO service_role;
ALTER TABLE public.world_memory ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_memory ON public.world_memory FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.story_entities (user_id uuid NOT NULL, story_id text NOT NULL, kind text NOT NULL CHECK (kind IN ('character','location','artifact')), entity_id text NOT NULL, PRIMARY KEY(user_id,story_id,kind,entity_id), FOREIGN KEY(user_id,story_id) REFERENCES public.stories(user_id,id) ON DELETE CASCADE);
GRANT SELECT ON public.story_entities TO authenticated;
GRANT ALL ON public.story_entities TO service_role;
ALTER TABLE public.story_entities ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_entities ON public.story_entities FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.generation_cooldowns (user_id uuid PRIMARY KEY, last_generated_at timestamptz, cooldown_ms bigint NOT NULL DEFAULT 64800000 CHECK (cooldown_ms = 64800000));
GRANT SELECT ON public.generation_cooldowns TO authenticated;
GRANT ALL ON public.generation_cooldowns TO service_role;
ALTER TABLE public.generation_cooldowns ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_cooldown ON public.generation_cooldowns FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE TABLE public.generation_jobs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, status text NOT NULL CHECK(status IN ('running','done','error')), started_at timestamptz NOT NULL DEFAULT now(), error text, story_id text);
GRANT SELECT ON public.generation_jobs TO authenticated;
GRANT ALL ON public.generation_jobs TO service_role;
ALTER TABLE public.generation_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_jobs ON public.generation_jobs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE UNIQUE INDEX one_running_job ON public.generation_jobs(user_id) WHERE status='running';
CREATE INDEX jobs_by_user ON public.generation_jobs(user_id,started_at DESC);

CREATE FUNCTION public.read_universe() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public AS $$
DECLARE u uuid := auth.uid(); child jsonb; world jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 SELECT data INTO child FROM public.child_profiles WHERE user_id=u;
 IF child IS NULL THEN RETURN NULL; END IF;
 SELECT jsonb_build_object('child',child,'voice',COALESCE((SELECT data FROM public.voice_profiles WHERE user_id=u),'{"status":"none"}'::jsonb),'stories',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.stories WHERE user_id=u),'[]'::jsonb),'characters',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.characters WHERE user_id=u),'[]'::jsonb),'locations',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.locations WHERE user_id=u),'[]'::jsonb),'artifacts',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.artifacts WHERE user_id=u),'[]'::jsonb),'memory',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.world_memory WHERE user_id=u),'[]'::jsonb),'lastGeneratedAt',(SELECT last_generated_at FROM public.generation_cooldowns WHERE user_id=u),'job',(SELECT jsonb_build_object('id',id,'status',status,'startedAt',started_at,'error',error) FROM public.generation_jobs WHERE user_id=u ORDER BY started_at DESC LIMIT 1)) INTO world;
 RETURN world;
END $$;
REVOKE ALL ON FUNCTION public.read_universe() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.read_universe() TO authenticated;

CREATE FUNCTION public.write_universe(p_user uuid,p_world jsonb,p_import boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE item jsonb; n integer; sid text; ent text;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 IF p_import AND EXISTS(SELECT 1 FROM public.child_profiles WHERE user_id=p_user) THEN RETURN; END IF;
 INSERT INTO public.child_profiles(user_id,data) VALUES(p_user,p_world->'child') ON CONFLICT(user_id) DO UPDATE SET data=EXCLUDED.data,revision=child_profiles.revision+1;
 INSERT INTO public.voice_profiles(user_id,data) VALUES(p_user,p_world->'voice') ON CONFLICT(user_id) DO UPDATE SET data=EXCLUDED.data;
 FOR item,n IN SELECT value,ordinality::integer-1 FROM jsonb_array_elements(p_world->'stories') WITH ORDINALITY LOOP
 sid:=item->>'id';
 INSERT INTO public.stories VALUES(p_user,sid,n,item) ON CONFLICT(user_id,id) DO UPDATE SET position=EXCLUDED.position,data=EXCLUDED.data;
 INSERT INTO public.story_scenes SELECT p_user,sid,ordinality::integer-1,value FROM jsonb_array_elements(item->'scenes') WITH ORDINALITY ON CONFLICT(user_id,story_id,position) DO UPDATE SET data=EXCLUDED.data;
 INSERT INTO public.story_entities VALUES(p_user,sid,'location',item->>'locationId') ON CONFLICT DO NOTHING;
 FOR ent IN SELECT jsonb_array_elements_text(item->'characterIds') LOOP INSERT INTO public.story_entities VALUES(p_user,sid,'character',ent) ON CONFLICT DO NOTHING; END LOOP;
 FOR ent IN SELECT jsonb_array_elements_text(item->'artifactIds') LOOP INSERT INTO public.story_entities VALUES(p_user,sid,'artifact',ent) ON CONFLICT DO NOTHING; END LOOP;
 END LOOP;
 INSERT INTO public.characters SELECT p_user,value->>'id',ordinality::integer-1,value FROM jsonb_array_elements(p_world->'characters') WITH ORDINALITY ON CONFLICT(user_id,id) DO UPDATE SET data=EXCLUDED.data,position=EXCLUDED.position;
 INSERT INTO public.locations SELECT p_user,value->>'id',ordinality::integer-1,value FROM jsonb_array_elements(p_world->'locations') WITH ORDINALITY ON CONFLICT(user_id,id) DO UPDATE SET data=EXCLUDED.data,position=EXCLUDED.position;
 INSERT INTO public.artifacts SELECT p_user,value->>'id',ordinality::integer-1,value FROM jsonb_array_elements(p_world->'artifacts') WITH ORDINALITY ON CONFLICT(user_id,id) DO UPDATE SET data=EXCLUDED.data,position=EXCLUDED.position;
 INSERT INTO public.world_memory SELECT p_user,ordinality::integer-1,value FROM jsonb_array_elements(p_world->'memory') WITH ORDINALITY ON CONFLICT(user_id,position) DO UPDATE SET data=EXCLUDED.data;
 INSERT INTO public.generation_cooldowns(user_id,last_generated_at) VALUES(p_user,CASE WHEN p_import THEN LEAST((p_world->>'lastGeneratedAt')::timestamptz,now()) ELSE (p_world->>'lastGeneratedAt')::timestamptz END) ON CONFLICT(user_id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.write_universe(uuid,jsonb,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.write_universe(uuid,jsonb,boolean) TO service_role;

CREATE FUNCTION public.begin_story(p_user uuid,p_cooldown_ms bigint) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE last_at timestamptz; job_id uuid;
BEGIN
 IF p_cooldown_ms <> 64800000 THEN RAISE EXCEPTION 'Invalid cooldown'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 SELECT last_generated_at INTO last_at FROM public.generation_cooldowns WHERE user_id=p_user;
 IF last_at IS NOT NULL AND now() < last_at + p_cooldown_ms * interval '1 millisecond' THEN RAISE EXCEPTION 'COOLDOWN'; END IF;
 IF EXISTS(SELECT 1 FROM public.generation_jobs WHERE user_id=p_user AND status='running') THEN RAISE EXCEPTION 'ALREADY_RUNNING'; END IF;
 INSERT INTO public.generation_jobs(user_id,status) VALUES(p_user,'running') RETURNING id INTO job_id;
 RETURN job_id;
END $$;
REVOKE ALL ON FUNCTION public.begin_story(uuid,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.begin_story(uuid,bigint) TO service_role;

CREATE FUNCTION public.finish_story(p_user uuid,p_job uuid,p_world jsonb,p_story text) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 IF NOT EXISTS(SELECT 1 FROM public.generation_jobs WHERE id=p_job AND user_id=p_user AND status='running') THEN RAISE EXCEPTION 'Invalid job'; END IF;
 p_world:=jsonb_set(p_world,'{child}',(SELECT data FROM public.child_profiles WHERE user_id=p_user));
 p_world:=jsonb_set(p_world,'{voice}',(SELECT data FROM public.voice_profiles WHERE user_id=p_user));
 PERFORM public.write_universe(p_user,p_world,false);
 UPDATE public.generation_cooldowns SET last_generated_at=now() WHERE user_id=p_user;
 UPDATE public.generation_jobs SET status='done',story_id=p_story WHERE id=p_job AND user_id=p_user;
END $$;
REVOKE ALL ON FUNCTION public.finish_story(uuid,uuid,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_story(uuid,uuid,jsonb,text) TO service_role;