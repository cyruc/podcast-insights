-- One row per processed episode.
--
-- Segments (chapters, sponsor reads, promos) are stored as one JSON array
-- because the app always reads and writes them together with the episode.
-- If ad sales later needs to query across episodes ("every Acme read this
-- quarter"), segments should move to their own table.
CREATE TABLE IF NOT EXISTS episodes (
  id           text PRIMARY KEY,
  show         text NOT NULL,
  title        text NOT NULL,
  published_at date NOT NULL,
  duration_sec integer NOT NULL,
  summary      text NOT NULL,
  segments     jsonb NOT NULL,
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- One row per processing run, so the site can show progress while a run is
-- in flight. The home page form creates the row when a run is queued, and each step
-- of the workflow updates it.
--
-- stage_started maps a stage name to the time it began, for example
-- {"queue": "...", "feed": "...", "transcribe": "..."}. A stage's duration is
-- the gap to the next stage's start, so no step has to record its own end.
CREATE TABLE IF NOT EXISTS runs (
  run_id        text PRIMARY KEY,
  source        text NOT NULL DEFAULT 'web',     -- web for runs started from the home page form
  status        text NOT NULL DEFAULT 'running', -- running, done or failed
  stage         text NOT NULL DEFAULT 'queue',   -- the stage it is in, or failed in
  stage_started jsonb NOT NULL DEFAULT '{}',
  episode_id    text,                            -- known once the feed is read
  show          text,
  title         text,
  published_at  date,
  error         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  finished_at   timestamptz
);

-- Added after the table first shipped, so existing databases get it too.
ALTER TABLE runs ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'web';
ALTER TABLE runs ALTER COLUMN source SET DEFAULT 'web';
