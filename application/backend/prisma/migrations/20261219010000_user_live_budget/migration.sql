CREATE TABLE "user_live_usage" (
    "userId" TEXT PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
    "day" DATE NOT NULL,
    "attempts" INTEGER NOT NULL
);

-- Lock the shared day first. A rejected account must not consume shared capacity.
CREATE FUNCTION reserve_live_attempt(account_id TEXT, global_cap INTEGER, account_cap INTEGER)
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  today DATE := (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date;
  used INTEGER;
BEGIN
  IF global_cap <= 0 THEN RETURN 'DAILY_LIMIT'; END IF;
  IF account_cap <= 0 THEN RETURN 'USER_DAILY_LIMIT'; END IF;
  INSERT INTO live_usage (day, attempts) VALUES (today, 0) ON CONFLICT DO NOTHING;
  SELECT attempts INTO used FROM live_usage WHERE day = today FOR UPDATE;
  IF used >= global_cap THEN RETURN 'DAILY_LIMIT'; END IF;

  INSERT INTO user_live_usage ("userId", day, attempts) VALUES (account_id, today, 1)
  ON CONFLICT ("userId") DO UPDATE SET
    day = today,
    attempts = CASE WHEN user_live_usage.day = today THEN user_live_usage.attempts + 1 ELSE 1 END
  WHERE user_live_usage.day <> today OR user_live_usage.attempts < account_cap;
  IF NOT FOUND THEN RETURN 'USER_DAILY_LIMIT'; END IF;

  UPDATE live_usage SET attempts = attempts + 1 WHERE day = today;
  RETURN 'OK';
END;
$$;
