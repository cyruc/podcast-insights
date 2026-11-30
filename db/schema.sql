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
