CREATE OR REPLACE FUNCTION public.finish_sphere_story_with_narration(p_user uuid, p_request uuid, p_job uuid, p_world jsonb, p_story text, p_audio_status text)
RETURNS void LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF p_audio_status IS NULL OR p_audio_status NOT IN ('ready','error','unknown') THEN RAISE EXCEPTION 'INVALID_AUDIO_STATUS'; END IF;
 PERFORM public.finish_sphere_story(p_user,p_request,p_job,p_world,p_story);
 INSERT INTO public.story_narration(user_id,story_id,scene,status,path)
 VALUES(p_user,p_story,0,p_audio_status,CASE WHEN p_audio_status='ready' THEN p_user::text || '/' || p_job::text || '/0.mp3' ELSE NULL END);
END $$;
REVOKE ALL ON FUNCTION public.finish_sphere_story_with_narration(uuid,uuid,uuid,jsonb,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_sphere_story_with_narration(uuid,uuid,uuid,jsonb,text,text) TO service_role;