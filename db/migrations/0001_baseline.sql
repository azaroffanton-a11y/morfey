-- Morfey database, baseline.
-- The schema of the service as it ran on 2 January 2027, rebuilt for its own PostgreSQL:
-- tables, constraints, indexes, row security and routines are reproduced as they were.
-- Only the surroundings differ: the signed-in account comes from the transaction setting
-- `request.account`, which the application sets after it has verified the session, and
-- recordings live in object storage, so there are no storage tables or policies here.
--
-- Applied by db/migrate.ts as the owner role. The application connects as a separate
-- login role that is a member of `authenticated` and owns nothing: row security applies
-- to it, and writes go through the SECURITY DEFINER routines below.

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
END $$;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO authenticated;

-- Accounts and the identity of the current request.
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO authenticated;

CREATE TABLE auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT users_email_shape CHECK (email = lower(btrim(email)) AND char_length(email) BETWEEN 3 AND 320)
);
CREATE UNIQUE INDEX users_email ON auth.users USING btree (email);

CREATE FUNCTION auth.uid() RETURNS uuid
 LANGUAGE sql STABLE
AS $$ SELECT nullif(current_setting('request.account', true), '')::uuid $$;

-- Kept for the routines that once also admitted a privileged caller: there is none here.
CREATE FUNCTION auth.role() RETURNS text
 LANGUAGE sql STABLE
AS $$ SELECT 'authenticated'::text $$;

REVOKE ALL ON FUNCTION auth.uid(), auth.role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth.uid(), auth.role() TO authenticated;

-- Tables
CREATE TABLE public.stories (
  user_id uuid NOT NULL,
  id text NOT NULL,
  "position" integer NOT NULL,
  data jsonb NOT NULL
);
CREATE TABLE public.child_voice_sessions (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  caller_text text NOT NULL DEFAULT ''::text,
  status text NOT NULL DEFAULT 'active'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  seconds double precision,
  finalized boolean NOT NULL DEFAULT false,
  transcript jsonb NOT NULL DEFAULT '[]'::jsonb,
  knowledge_status text NOT NULL DEFAULT 'pending'::text,
  context_notes jsonb,
  opening_interest text
);
CREATE TABLE public.artifacts (
  user_id uuid NOT NULL,
  id text NOT NULL,
  "position" integer NOT NULL,
  data jsonb NOT NULL
);
CREATE TABLE public.characters (
  user_id uuid NOT NULL,
  id text NOT NULL,
  "position" integer NOT NULL,
  data jsonb NOT NULL
);
CREATE TABLE public.child_profiles (
  user_id uuid NOT NULL,
  data jsonb NOT NULL,
  revision bigint NOT NULL DEFAULT 0,
  onboarding_complete boolean NOT NULL DEFAULT false
);
CREATE TABLE public.generation_cooldowns (
  user_id uuid NOT NULL,
  last_generated_at timestamp with time zone,
  cooldown_ms bigint NOT NULL DEFAULT 64800000
);
CREATE TABLE public.generation_jobs (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  status text NOT NULL,
  started_at timestamp with time zone NOT NULL DEFAULT now(),
  error text,
  story_id text
);
CREATE TABLE public.knowledge_tags (
  user_id uuid NOT NULL,
  key text NOT NULL,
  category text NOT NULL,
  text text NOT NULL,
  deleted boolean NOT NULL DEFAULT false,
  source text NOT NULL DEFAULT 'parent'::text,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  added_at timestamp with time zone DEFAULT now()
);
CREATE TABLE public.locations (
  user_id uuid NOT NULL,
  id text NOT NULL,
  "position" integer NOT NULL,
  data jsonb NOT NULL
);
CREATE TABLE public.parent_chat_messages (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  client_id text NOT NULL,
  role text NOT NULL,
  parts jsonb NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.parent_chat_turns (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  request_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'running'::text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  finished_at timestamp with time zone
);
CREATE TABLE public.sphere_story_requests (
  id uuid NOT NULL,
  user_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending'::text,
  confirmed_text text NOT NULL,
  job_id uuid,
  story_id text,
  finished boolean NOT NULL DEFAULT false,
  scene integer NOT NULL DEFAULT 0,
  elapsed double precision NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  creating_at timestamp with time zone,
  finished_at timestamp with time zone,
  playback_outcome text
);
CREATE TABLE public.story_entities (
  user_id uuid NOT NULL,
  story_id text NOT NULL,
  kind text NOT NULL,
  entity_id text NOT NULL
);
CREATE TABLE public.story_narration (
  user_id uuid NOT NULL,
  story_id text NOT NULL,
  scene integer NOT NULL,
  status text NOT NULL,
  path text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  manual_retries integer NOT NULL DEFAULT 0
);
CREATE TABLE public.story_scenes (
  user_id uuid NOT NULL,
  story_id text NOT NULL,
  "position" integer NOT NULL,
  data jsonb NOT NULL
);
CREATE TABLE public.voice_profiles (
  user_id uuid NOT NULL,
  data jsonb NOT NULL DEFAULT '{"status": "none"}'::jsonb
);
CREATE TABLE public.world_memory (
  user_id uuid NOT NULL,
  "position" integer NOT NULL,
  data jsonb NOT NULL
);

-- Constraints
ALTER TABLE public.artifacts ADD CONSTRAINT artifacts_pkey PRIMARY KEY (user_id, id);
ALTER TABLE public.characters ADD CONSTRAINT characters_pkey PRIMARY KEY (user_id, id);
ALTER TABLE public.child_profiles ADD CONSTRAINT child_profiles_pkey PRIMARY KEY (user_id);
ALTER TABLE public.child_voice_sessions ADD CONSTRAINT child_voice_sessions_pkey PRIMARY KEY (id);
ALTER TABLE public.generation_cooldowns ADD CONSTRAINT generation_cooldowns_pkey PRIMARY KEY (user_id);
ALTER TABLE public.generation_jobs ADD CONSTRAINT generation_jobs_pkey PRIMARY KEY (id);
ALTER TABLE public.knowledge_tags ADD CONSTRAINT knowledge_tags_pkey PRIMARY KEY (user_id, key);
ALTER TABLE public.locations ADD CONSTRAINT locations_pkey PRIMARY KEY (user_id, id);
ALTER TABLE public.parent_chat_messages ADD CONSTRAINT parent_chat_messages_pkey PRIMARY KEY (id);
ALTER TABLE public.parent_chat_turns ADD CONSTRAINT parent_chat_turns_pkey PRIMARY KEY (id);
ALTER TABLE public.sphere_story_requests ADD CONSTRAINT sphere_story_requests_pkey PRIMARY KEY (id);
ALTER TABLE public.stories ADD CONSTRAINT stories_pkey PRIMARY KEY (user_id, id);
ALTER TABLE public.story_entities ADD CONSTRAINT story_entities_pkey PRIMARY KEY (user_id, story_id, kind, entity_id);
ALTER TABLE public.story_narration ADD CONSTRAINT story_narration_pkey PRIMARY KEY (user_id, story_id, scene);
ALTER TABLE public.story_scenes ADD CONSTRAINT story_scenes_pkey PRIMARY KEY (user_id, story_id, "position");
ALTER TABLE public.voice_profiles ADD CONSTRAINT voice_profiles_pkey PRIMARY KEY (user_id);
ALTER TABLE public.world_memory ADD CONSTRAINT world_memory_pkey PRIMARY KEY (user_id, "position");
ALTER TABLE public.parent_chat_messages ADD CONSTRAINT parent_chat_messages_user_id_client_id_key UNIQUE (user_id, client_id);
ALTER TABLE public.parent_chat_turns ADD CONSTRAINT parent_chat_turns_user_id_request_id_key UNIQUE (user_id, request_id);
ALTER TABLE public.child_voice_sessions ADD CONSTRAINT child_voice_sessions_opening_interest_check CHECK (((opening_interest IS NULL) OR (char_length(opening_interest) <= 300)));
ALTER TABLE public.child_voice_sessions ADD CONSTRAINT child_voice_sessions_status_check CHECK ((status = ANY (ARRAY['active'::text, 'closed'::text, 'interrupted'::text])));
ALTER TABLE public.child_voice_sessions ADD CONSTRAINT child_voice_sessions_transcript_check CHECK ((jsonb_typeof(transcript) = 'array'::text));
ALTER TABLE public.generation_cooldowns ADD CONSTRAINT generation_cooldowns_cooldown_ms_check CHECK ((cooldown_ms = 64800000));
ALTER TABLE public.generation_jobs ADD CONSTRAINT generation_jobs_status_check CHECK ((status = ANY (ARRAY['running'::text, 'done'::text, 'error'::text])));
ALTER TABLE public.parent_chat_messages ADD CONSTRAINT parent_chat_messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text])));
ALTER TABLE public.parent_chat_turns ADD CONSTRAINT parent_chat_turns_status_check CHECK ((status = ANY (ARRAY['running'::text, 'done'::text, 'error'::text, 'cancelled'::text, 'unknown'::text])));
ALTER TABLE public.sphere_story_requests ADD CONSTRAINT sphere_story_requests_playback_outcome_check CHECK ((playback_outcome = ANY (ARRAY['completed'::text, 'stopped'::text])));
ALTER TABLE public.sphere_story_requests ADD CONSTRAINT sphere_story_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'running'::text, 'saved'::text, 'error'::text, 'cancelled'::text])));
ALTER TABLE public.story_entities ADD CONSTRAINT story_entities_kind_check CHECK ((kind = ANY (ARRAY['character'::text, 'location'::text, 'artifact'::text])));
ALTER TABLE public.story_narration ADD CONSTRAINT story_narration_manual_retries_check CHECK (((manual_retries >= 0) AND (manual_retries <= 1)));
ALTER TABLE public.story_narration ADD CONSTRAINT story_narration_scene_check CHECK (((scene >= 0) AND (scene <= 7)));
ALTER TABLE public.story_narration ADD CONSTRAINT story_narration_status_check CHECK ((status = ANY (ARRAY['generating'::text, 'ready'::text, 'error'::text, 'unknown'::text])));
ALTER TABLE public.sphere_story_requests ADD CONSTRAINT sphere_story_requests_id_fkey FOREIGN KEY (id) REFERENCES child_voice_sessions(id);
ALTER TABLE public.story_entities ADD CONSTRAINT story_entities_user_id_story_id_fkey FOREIGN KEY (user_id, story_id) REFERENCES stories(user_id, id) ON DELETE CASCADE;
ALTER TABLE public.story_narration ADD CONSTRAINT story_narration_user_id_story_id_fkey FOREIGN KEY (user_id, story_id) REFERENCES stories(user_id, id) ON DELETE CASCADE;
ALTER TABLE public.story_scenes ADD CONSTRAINT story_scenes_user_id_story_id_fkey FOREIGN KEY (user_id, story_id) REFERENCES stories(user_id, id) ON DELETE CASCADE;

-- Indexes
CREATE UNIQUE INDEX voice_one_active ON public.child_voice_sessions USING btree (user_id) WHERE (status = 'active'::text);
CREATE INDEX voice_owner_date ON public.child_voice_sessions USING btree (user_id, created_at);
CREATE INDEX jobs_by_user ON public.generation_jobs USING btree (user_id, started_at DESC);
CREATE UNIQUE INDEX one_running_job ON public.generation_jobs USING btree (user_id) WHERE (status = 'running'::text);
CREATE INDEX parent_messages_chronology ON public.parent_chat_messages USING btree (user_id, created_at, id);
CREATE UNIQUE INDEX parent_one_running_turn ON public.parent_chat_turns USING btree (user_id) WHERE (status = 'running'::text);
CREATE INDEX sphere_story_owner_date ON public.sphere_story_requests USING btree (user_id, created_at DESC);

-- Routines
CREATE OR REPLACE FUNCTION public.begin_parent_chat(p_request uuid, p_client_id text, p_text text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;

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

CREATE OR REPLACE FUNCTION public.begin_voice_dialogue(p_run uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user::text || ':voice',0));
  UPDATE public.child_voice_sessions SET status = 'interrupted' WHERE user_id = v_user AND status = 'active' AND updated_at < now() - interval '90 seconds';
  IF EXISTS (SELECT 1 FROM public.child_voice_sessions WHERE user_id = v_user AND status = 'active') THEN RAISE EXCEPTION 'VOICE_ALREADY_RUNNING'; END IF;
  INSERT INTO public.child_voice_sessions(id, user_id) VALUES (p_run, v_user);
END;
$function$;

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

CREATE OR REPLACE FUNCTION public.claim_story_narration(p_story text, p_scene integer)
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

CREATE OR REPLACE FUNCTION public.claim_voice_knowledge(p_run uuid, p_before_story boolean DEFAULT false)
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

CREATE OR REPLACE FUNCTION public.clear_account_data(p_scope text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid:=auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 IF p_scope NOT IN ('history','world','account') THEN RAISE EXCEPTION 'INVALID_SCOPE'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text || ':parent-chat',0));
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text || ':voice',0));
 IF EXISTS(SELECT 1 FROM public.generation_jobs WHERE user_id=u AND status='running') OR EXISTS(SELECT 1 FROM public.parent_chat_turns WHERE user_id=u AND status='running') OR EXISTS(SELECT 1 FROM public.child_voice_sessions WHERE user_id=u AND status='active' AND updated_at>now()-interval '90 seconds') THEN RAISE EXCEPTION 'ALREADY_RUNNING'; END IF;
 IF p_scope IN ('history','account') THEN DELETE FROM public.parent_chat_messages WHERE user_id=u; DELETE FROM public.parent_chat_turns WHERE user_id=u; DELETE FROM public.child_voice_sessions WHERE user_id=u; UPDATE public.knowledge_tags SET added_at=NULL WHERE user_id=u; END IF;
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
END $function$;

CREATE OR REPLACE FUNCTION public.complete_introduction(p_name text, p_age integer, p_interests jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
END $function$;

CREATE OR REPLACE FUNCTION public.delete_own_account()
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

CREATE OR REPLACE FUNCTION public.end_parent_chat(p_request uuid, p_status text DEFAULT 'cancelled'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
  IF p_status NOT IN ('cancelled', 'error', 'unknown') THEN RAISE EXCEPTION 'INVALID_STATUS'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text || ':parent-chat', 0));
  UPDATE public.parent_chat_turns SET status = p_status, finished_at = now() WHERE user_id = auth.uid() AND request_id = p_request AND status = 'running';
END;
$function$;

CREATE OR REPLACE FUNCTION public.fail_story(p_job uuid, p_request uuid DEFAULT NULL::uuid)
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

CREATE OR REPLACE FUNCTION public.finish_parent_chat(p_turn uuid, p_client_id text, p_text text)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.finish_parent_command(p_turn uuid, p_client_id text, p_text text, p_tags jsonb)
 RETURNS timestamp with time zone
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
END $function$;

CREATE OR REPLACE FUNCTION public.finish_sphere_story(p_user uuid, p_request uuid, p_job uuid, p_world jsonb, p_story text)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 IF NOT EXISTS (SELECT 1 FROM public.sphere_story_requests WHERE id=p_request AND user_id=p_user AND status='running' AND job_id=p_job) THEN RAISE EXCEPTION 'INVALID_REQUEST'; END IF;
 PERFORM public.finish_story(p_user,p_job,p_world,p_story);
 UPDATE public.sphere_story_requests SET status='saved',story_id=p_story WHERE id=p_request AND user_id=p_user;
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

CREATE OR REPLACE FUNCTION public.finish_story(p_user uuid, p_job uuid, p_world jsonb, p_story text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE item jsonb;
BEGIN
 IF p_user IS DISTINCT FROM auth.uid() AND COALESCE(auth.role(),'') <> 'service_role' THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_user::text,0));
 IF NOT EXISTS(SELECT 1 FROM public.generation_jobs WHERE id=p_job AND user_id=p_user AND status='running') THEN RAISE EXCEPTION 'Invalid job'; END IF;
 IF jsonb_typeof(p_world->'stories') = 'array' THEN
  SELECT value INTO item FROM jsonb_array_elements(p_world->'stories') WHERE value->>'id'=p_story LIMIT 1;
 END IF;
 IF item IS NULL OR jsonb_typeof(item->'scenes') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_STORY'; END IF;
 -- The new story becomes the first one; earlier stories keep their order behind it.
 IF NOT EXISTS(SELECT 1 FROM public.stories WHERE user_id=p_user AND id=p_story) THEN
  UPDATE public.stories SET position=position+1 WHERE user_id=p_user;
 END IF;
 INSERT INTO public.stories(user_id,id,position,data) VALUES(p_user,p_story,0,item)
  ON CONFLICT(user_id,id) DO UPDATE SET data=EXCLUDED.data;
 INSERT INTO public.story_scenes(user_id,story_id,position,data)
  SELECT p_user,p_story,ordinality::integer-1,value FROM jsonb_array_elements(item->'scenes') WITH ORDINALITY
  ON CONFLICT(user_id,story_id,position) DO UPDATE SET data=EXCLUDED.data;
 INSERT INTO public.generation_cooldowns(user_id,last_generated_at) VALUES(p_user,now())
  ON CONFLICT(user_id) DO UPDATE SET last_generated_at=now();
 UPDATE public.generation_jobs SET status='done',story_id=p_story WHERE id=p_job AND user_id=p_user;
END $function$;

CREATE OR REPLACE FUNCTION public.finish_story_narration(p_story text, p_scene integer, p_status text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE u uuid:=auth.uid(); BEGIN IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF; IF p_status IS NULL OR p_status NOT IN ('ready','error','unknown') THEN RAISE EXCEPTION 'INVALID_AUDIO_STATUS'; END IF; UPDATE public.story_narration SET status=p_status,path=CASE WHEN p_status='ready' THEN u::text||'/'||p_story||'/'||p_scene::text||'.mp3' ELSE path END WHERE user_id=u AND story_id=p_story AND scene=p_scene AND (status='generating' OR (p_status='ready' AND status IN ('unknown','error'))); END $function$;

CREATE OR REPLACE FUNCTION public.finish_voice_knowledge(p_run uuid, p_status text)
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

CREATE OR REPLACE FUNCTION public.read_universe()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE u uuid:=auth.uid(); child jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 SELECT data INTO child FROM public.child_profiles WHERE user_id=u;
 IF child IS NULL THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('child',child,'onboardingComplete',(SELECT onboarding_complete FROM public.child_profiles WHERE user_id=u),'knowledge',COALESCE((SELECT jsonb_agg(jsonb_build_object('key',key,'category',category,'text',text,'deleted',deleted,'source',source,'addedAt',added_at) ORDER BY updated_at) FROM public.knowledge_tags WHERE user_id=u),'[]'::jsonb),'voice',COALESCE((SELECT data FROM public.voice_profiles WHERE user_id=u),'{"status":"none"}'::jsonb),'stories',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.stories WHERE user_id=u),'[]'::jsonb),'characters',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.characters WHERE user_id=u),'[]'::jsonb),'locations',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.locations WHERE user_id=u),'[]'::jsonb),'artifacts',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.artifacts WHERE user_id=u),'[]'::jsonb),'memory',COALESCE((SELECT jsonb_agg(data ORDER BY position) FROM public.world_memory WHERE user_id=u),'[]'::jsonb),'lastGeneratedAt',(SELECT last_generated_at FROM public.generation_cooldowns WHERE user_id=u),'job',(SELECT jsonb_build_object('id',id,'status',status,'startedAt',started_at,'error',error) FROM public.generation_jobs WHERE user_id=u ORDER BY started_at DESC LIMIT 1));
END $function$;

CREATE OR REPLACE FUNCTION public.request_sphere_story(p_run uuid, p_confirmed_text text)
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

CREATE OR REPLACE FUNCTION public.reset_universe()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid := auth.uid();
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 IF EXISTS(SELECT 1 FROM public.generation_jobs WHERE user_id=u AND status='running') THEN RAISE EXCEPTION 'ALREADY_RUNNING'; END IF;
 DELETE FROM public.story_entities WHERE user_id=u;
 DELETE FROM public.story_scenes WHERE user_id=u;
 DELETE FROM public.stories WHERE user_id=u;
 DELETE FROM public.characters WHERE user_id=u;
 DELETE FROM public.locations WHERE user_id=u;
 DELETE FROM public.artifacts WHERE user_id=u;
 DELETE FROM public.world_memory WHERE user_id=u;
 DELETE FROM public.generation_jobs WHERE user_id=u;
 UPDATE public.generation_cooldowns SET last_generated_at=NULL WHERE user_id=u;
 UPDATE public.child_profiles SET revision=revision+1 WHERE user_id=u;
END $function$;

CREATE OR REPLACE FUNCTION public.retry_story_narration(p_story text, p_scene integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE u uuid:=auth.uid(); BEGIN IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF; IF NOT EXISTS(SELECT 1 FROM public.sphere_story_requests WHERE user_id=u AND story_id=p_story AND status='saved') THEN RAISE EXCEPTION 'STORY_NOT_FOUND'; END IF; UPDATE public.story_narration SET status='generating',manual_retries=manual_retries+1,created_at=now() WHERE user_id=u AND story_id=p_story AND scene=p_scene AND status IN ('unknown','error') AND manual_retries=0; RETURN FOUND; END $function$;

CREATE OR REPLACE FUNCTION public.save_voice_knowledge(p_run uuid, p_tags jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE u uuid:=auth.uid(); tag jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'UNAUTHORIZED'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(u::text,0));
 IF NOT EXISTS(SELECT 1 FROM public.child_voice_sessions WHERE user_id=u AND id=p_run AND knowledge_status='running') OR NOT EXISTS(SELECT 1 FROM public.child_profiles WHERE user_id=u) THEN RAISE EXCEPTION 'MISSING_SESSION'; END IF;
 IF jsonb_typeof(p_tags)<>'array' OR jsonb_array_length(p_tags)>12 THEN RAISE EXCEPTION 'INVALID_TAGS'; END IF;
 FOR tag IN SELECT value FROM jsonb_array_elements(p_tags) LOOP
  IF length(trim(tag->>'text')) NOT BETWEEN 1 AND 300 OR tag->>'category' NOT IN ('fact','interest','character','location','artifact') THEN RAISE EXCEPTION 'INVALID_TAG'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.knowledge_tags WHERE user_id=u AND category=tag->>'category' AND lower(text)=lower(trim(tag->>'text'))) THEN
   INSERT INTO public.knowledge_tags(user_id,key,category,text,source) VALUES(u,gen_random_uuid()::text,tag->>'category',trim(tag->>'text'),'voice');
  END IF;
 END LOOP;
 UPDATE public.child_voice_sessions SET knowledge_status='done' WHERE user_id=u AND id=p_run;
END $function$;

CREATE OR REPLACE FUNCTION public.save_voice_memory(p_run uuid, p_tags jsonb, p_context_notes jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION public.stamp_sphere_journal()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
 IF NEW.status='running' AND OLD.status IS DISTINCT FROM NEW.status THEN NEW.creating_at := COALESCE(OLD.creating_at,now()); END IF;
 IF NEW.finished AND NOT OLD.finished THEN NEW.finished_at := now(); END IF;
 IF OLD.finished THEN NEW.finished := true; NEW.finished_at := OLD.finished_at; NEW.playback_outcome := OLD.playback_outcome; END IF;
 RETURN NEW;
END $function$;

CREATE OR REPLACE FUNCTION public.update_voice_dialogue(p_run uuid, p_text text, p_status text DEFAULT 'active'::text, p_seconds double precision DEFAULT NULL::double precision, p_finalized boolean DEFAULT false, p_transcript jsonb DEFAULT NULL::jsonb, p_opening_interest text DEFAULT NULL::text)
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

CREATE OR REPLACE FUNCTION public.write_universe(p_user uuid, p_world jsonb, p_import boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
END $function$;

-- Triggers
CREATE TRIGGER sphere_journal_timestamps BEFORE UPDATE ON public.sphere_story_requests FOR EACH ROW EXECUTE FUNCTION stamp_sphere_journal();

-- Row security: an account reads its own rows; what it may change directly is listed here,
-- everything else goes through the routines.
ALTER TABLE public.artifacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.child_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.child_voice_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generation_cooldowns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generation_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_chat_turns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sphere_story_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_entities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_narration ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.story_scenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voice_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.world_memory ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_artifacts ON public.artifacts FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY own_characters ON public.characters FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY own_child ON public.child_profiles FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY update_own_child ON public.child_profiles FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));
CREATE POLICY voice_read_own ON public.child_voice_sessions FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY own_cooldown ON public.generation_cooldowns FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY own_jobs ON public.generation_jobs FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY own_knowledge ON public.knowledge_tags FOR ALL TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));
CREATE POLICY own_locations ON public.locations FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY parent_messages_read_own ON public.parent_chat_messages FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY parent_turns_read_own ON public.parent_chat_turns FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY sphere_story_progress ON public.sphere_story_requests FOR UPDATE TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id)) WITH CHECK ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY sphere_story_read ON public.sphere_story_requests FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY own_stories ON public.stories FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY own_entities ON public.story_entities FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY narration_read_own ON public.story_narration FOR SELECT TO authenticated USING ((( SELECT auth.uid() AS uid) = user_id));
CREATE POLICY own_scenes ON public.story_scenes FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY own_voice ON public.voice_profiles FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY update_own_voice ON public.voice_profiles FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));
CREATE POLICY own_memory ON public.world_memory FOR SELECT TO authenticated USING ((auth.uid() = user_id));

-- Privileges follow the policies.
GRANT SELECT ON public.artifacts TO authenticated;
GRANT SELECT ON public.characters TO authenticated;
GRANT SELECT ON public.child_profiles TO authenticated;
GRANT UPDATE (data) ON public.child_profiles TO authenticated;
GRANT SELECT ON public.child_voice_sessions TO authenticated;
GRANT SELECT ON public.generation_cooldowns TO authenticated;
GRANT SELECT ON public.generation_jobs TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.knowledge_tags TO authenticated;
GRANT SELECT ON public.locations TO authenticated;
GRANT SELECT ON public.parent_chat_messages TO authenticated;
GRANT SELECT ON public.parent_chat_turns TO authenticated;
GRANT SELECT ON public.sphere_story_requests TO authenticated;
GRANT UPDATE (finished, scene, elapsed, playback_outcome) ON public.sphere_story_requests TO authenticated;
GRANT SELECT ON public.stories TO authenticated;
GRANT SELECT ON public.story_entities TO authenticated;
GRANT SELECT ON public.story_narration TO authenticated;
GRANT SELECT ON public.story_scenes TO authenticated;
GRANT SELECT ON public.voice_profiles TO authenticated;
GRANT UPDATE (data) ON public.voice_profiles TO authenticated;
GRANT SELECT ON public.world_memory TO authenticated;

REVOKE ALL ON FUNCTION public.begin_parent_chat(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.begin_parent_chat(uuid, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.begin_story(uuid, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.begin_story(uuid, bigint) TO authenticated;
REVOKE ALL ON FUNCTION public.begin_voice_dialogue(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.begin_voice_dialogue(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.claim_sphere_story(uuid, uuid, bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_sphere_story(uuid, uuid, bigint) TO authenticated;
REVOKE ALL ON FUNCTION public.claim_story_narration(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_story_narration(text, integer) TO authenticated;
REVOKE ALL ON FUNCTION public.claim_voice_knowledge(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_voice_knowledge(uuid, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.clear_account_data(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.clear_account_data(text) TO authenticated;
REVOKE ALL ON FUNCTION public.complete_introduction(text, integer, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_introduction(text, integer, jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.delete_own_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;
REVOKE ALL ON FUNCTION public.end_parent_chat(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.end_parent_chat(uuid, text) TO authenticated;
REVOKE ALL ON FUNCTION public.fail_story(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fail_story(uuid, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.finish_parent_chat(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finish_parent_chat(uuid, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.finish_parent_command(uuid, text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finish_parent_command(uuid, text, text, jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.finish_sphere_story(uuid, uuid, uuid, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.finish_sphere_story_with_narration(uuid, uuid, uuid, jsonb, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finish_sphere_story_with_narration(uuid, uuid, uuid, jsonb, text, text) TO authenticated;
REVOKE ALL ON FUNCTION public.finish_story(uuid, uuid, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finish_story(uuid, uuid, jsonb, text) TO authenticated;
REVOKE ALL ON FUNCTION public.finish_story_narration(text, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finish_story_narration(text, integer, text) TO authenticated;
REVOKE ALL ON FUNCTION public.finish_voice_knowledge(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finish_voice_knowledge(uuid, text) TO authenticated;
REVOKE ALL ON FUNCTION public.mutate_knowledge(text, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mutate_knowledge(text, text, text, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.read_universe() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_universe() TO authenticated;
REVOKE ALL ON FUNCTION public.request_sphere_story(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_sphere_story(uuid, text) TO authenticated;
REVOKE ALL ON FUNCTION public.reset_universe() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reset_universe() TO authenticated;
REVOKE ALL ON FUNCTION public.retry_story_narration(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.retry_story_narration(text, integer) TO authenticated;
REVOKE ALL ON FUNCTION public.save_voice_knowledge(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_voice_knowledge(uuid, jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.save_voice_memory(uuid, jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_voice_memory(uuid, jsonb, jsonb) TO authenticated;
REVOKE ALL ON FUNCTION public.stamp_sphere_journal() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.update_voice_dialogue(uuid, text, text, double precision, boolean, jsonb, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_voice_dialogue(uuid, text, text, double precision, boolean, jsonb, text) TO authenticated;
REVOKE ALL ON FUNCTION public.write_universe(uuid, jsonb, boolean) FROM PUBLIC;
