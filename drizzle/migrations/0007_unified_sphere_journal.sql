ALTER TABLE public.child_voice_sessions ADD COLUMN transcript jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(transcript) = 'array');
ALTER TABLE public.sphere_story_requests ADD COLUMN creating_at timestamptz, ADD COLUMN finished_at timestamptz, ADD COLUMN playback_outcome text CHECK (playback_outcome IN ('completed','stopped'));
GRANT UPDATE(playback_outcome) ON public.sphere_story_requests TO authenticated;
CREATE FUNCTION public.stamp_sphere_journal() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.status='running' AND OLD.status IS DISTINCT FROM NEW.status THEN NEW.creating_at := COALESCE(OLD.creating_at,now()); END IF;
 IF NEW.finished AND NOT OLD.finished THEN NEW.finished_at := now(); END IF;
 IF OLD.finished THEN NEW.finished := true; NEW.finished_at := OLD.finished_at; NEW.playback_outcome := OLD.playback_outcome; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.stamp_sphere_journal() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER sphere_journal_timestamps BEFORE UPDATE ON public.sphere_story_requests FOR EACH ROW EXECUTE FUNCTION public.stamp_sphere_journal();