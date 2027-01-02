-- Sign-in by a code sent to the address, and the service's own sessions. The application
-- holds neither a code nor a session key: it hands in their hashes and these routines
-- decide. Tables here are reachable only through the routines below.

CREATE TABLE auth.access_codes (
  email text PRIMARY KEY,
  code_hash text NOT NULL,
  sent_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone NOT NULL
);

CREATE TABLE auth.sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  seen_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone NOT NULL
);
CREATE INDEX sessions_user ON auth.sessions USING btree (user_id);

CREATE TABLE auth.attempts (
  key text PRIMARY KEY,
  attempts integer NOT NULL,
  window_start timestamp with time zone NOT NULL DEFAULT now()
);

-- Counts one attempt under the key and says whether it is still within the limit. One
-- statement, so parallel requests cannot all read the same count.
CREATE FUNCTION auth.take_attempt(p_key text, p_limit integer, p_window interval) RETURNS boolean
 LANGUAGE sql
 SET search_path TO ''
AS $$
  INSERT INTO auth.attempts AS a (key, attempts) VALUES (p_key, 1)
  ON CONFLICT (key) DO UPDATE SET
    attempts = CASE WHEN a.window_start < now() - p_window THEN 1 ELSE a.attempts + 1 END,
    window_start = CASE WHEN a.window_start < now() - p_window THEN now() ELSE a.window_start END
  RETURNING a.attempts <= p_limit;
$$;

-- Registers a fresh code for the address: 'sent', or why not ('wait' — one was sent moments
-- ago, 'limit' — too many letters, 'invalid'). The letter itself is the application's part.
CREATE FUNCTION auth.issue_code(p_email text, p_code_hash text, p_address text) RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
DECLARE v_email text := lower(btrim(p_email));
BEGIN
  IF v_email IS NULL OR char_length(v_email) NOT BETWEEN 3 AND 320 OR position('@' IN v_email) < 2
     OR p_code_hash IS NULL OR char_length(p_code_hash) < 32 THEN
    RETURN 'invalid';
  END IF;
  DELETE FROM auth.access_codes WHERE expires_at < now();
  DELETE FROM auth.sessions WHERE expires_at < now();
  DELETE FROM auth.attempts WHERE window_start < now() - interval '2 days';
  IF EXISTS (SELECT 1 FROM auth.access_codes WHERE email = v_email AND sent_at > now() - interval '50 seconds') THEN
    RETURN 'wait';
  END IF;
  IF NOT auth.take_attempt('send-from:' || COALESCE(NULLIF(p_address, ''), 'none'), 100, interval '1 hour') THEN
    RETURN 'limit';
  END IF;
  IF NOT auth.take_attempt('send:' || v_email, 20, interval '1 day') THEN
    RETURN 'limit';
  END IF;
  INSERT INTO auth.access_codes (email, code_hash, expires_at)
  VALUES (v_email, p_code_hash, now() + interval '10 minutes')
  ON CONFLICT (email) DO UPDATE SET code_hash = EXCLUDED.code_hash, sent_at = now(), expires_at = EXCLUDED.expires_at;
  RETURN 'sent';
END $$;

-- The letter could not be sent: the code is withdrawn so the address may ask again at once.
CREATE FUNCTION auth.withdraw_code(p_email text, p_code_hash text) RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
  DELETE FROM auth.access_codes WHERE email = lower(btrim(p_email)) AND code_hash = p_code_hash;
$$;

-- Exchanges the right code for a session, once, within its ten minutes; the account is
-- created on its first sign-in. Every check takes an attempt first; only wrong codes keep it.
CREATE FUNCTION auth.redeem_code(p_email text, p_code_hash text, p_token_hash text, p_address text) RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
DECLARE
  v_email text := lower(btrim(p_email));
  v_from text;
  v_day text;
  v_user uuid;
BEGIN
  IF v_email IS NULL OR v_email = '' OR p_code_hash IS NULL
     OR p_token_hash IS NULL OR char_length(p_token_hash) < 32 THEN
    RETURN NULL;
  END IF;
  v_from := 'check:' || v_email || ':' || COALESCE(NULLIF(p_address, ''), 'none');
  v_day := 'check-day:' || v_email;
  IF NOT auth.take_attempt(v_from, 10, interval '1 day') THEN RETURN NULL; END IF;
  IF NOT auth.take_attempt(v_day, 30, interval '1 day') THEN RETURN NULL; END IF;
  DELETE FROM auth.access_codes WHERE email = v_email AND code_hash = p_code_hash AND expires_at > now();
  IF NOT FOUND THEN RETURN NULL; END IF;
  DELETE FROM auth.attempts WHERE key IN (v_from, v_day);
  INSERT INTO auth.users (email) VALUES (v_email) ON CONFLICT (email) DO NOTHING;
  SELECT id INTO v_user FROM auth.users WHERE email = v_email;
  INSERT INTO auth.sessions (token_hash, user_id, expires_at)
  VALUES (p_token_hash, v_user, now() + interval '180 days');
  RETURN v_user;
END $$;

-- The account a live session belongs to, or NULL. A session in use keeps its 180 days.
CREATE FUNCTION auth.session_account(p_token_hash text) RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
DECLARE v record;
BEGIN
  SELECT s.user_id, s.seen_at, u.email INTO v
  FROM auth.sessions s JOIN auth.users u ON u.id = s.user_id
  WHERE s.token_hash = p_token_hash AND s.expires_at > now();
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF v.seen_at < now() - interval '1 day' THEN
    UPDATE auth.sessions SET seen_at = now(), expires_at = now() + interval '180 days'
    WHERE token_hash = p_token_hash;
  END IF;
  RETURN jsonb_build_object('id', v.user_id, 'email', v.email);
END $$;

CREATE FUNCTION auth.end_session(p_token_hash text) RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $$
  DELETE FROM auth.sessions WHERE token_hash = p_token_hash;
$$;

REVOKE ALL ON FUNCTION
  auth.take_attempt(text, integer, interval),
  auth.issue_code(text, text, text),
  auth.withdraw_code(text, text),
  auth.redeem_code(text, text, text, text),
  auth.session_account(text),
  auth.end_session(text)
FROM PUBLIC;
GRANT EXECUTE ON FUNCTION
  auth.issue_code(text, text, text),
  auth.withdraw_code(text, text),
  auth.redeem_code(text, text, text, text),
  auth.session_account(text),
  auth.end_session(text)
TO authenticated;
