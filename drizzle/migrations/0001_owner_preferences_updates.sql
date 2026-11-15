GRANT UPDATE(data) ON public.child_profiles TO authenticated;
CREATE POLICY update_own_child ON public.child_profiles FOR UPDATE TO authenticated USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);
GRANT UPDATE(data) ON public.voice_profiles TO authenticated;
CREATE POLICY update_own_voice ON public.voice_profiles FOR UPDATE TO authenticated USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);