// Progress records for processing runs, stored in the runs table.
//
// Every write here is safe to repeat, because a workflow step can be retried
// and would then call the same function a second time.

import { db } from "./db";
import {
  WEB_RUNS_AT_ONCE,
  WEB_RUNS_PER_DAY,
  type Run,
  type StageId,
} from "./run-stages";

// Called as soon as a run is queued. "source" says whether it came from the
// home page form ("web") or the authenticated API ("api"). The first step can
// start before this insert lands; then the row exists and only its source is
// filled in.
export async function queueRun(
  runId: string,
  source: "web" | "api",
): Promise<void> {
  await db.query(
    `INSERT INTO runs (run_id, source, stage_started)
     VALUES ($1, $2, jsonb_build_object('queue', now()))
     ON CONFLICT (run_id) DO UPDATE SET source = EXCLUDED.source`,
    [runId, source],
  );
}

// How many more runs the home page form may start right now. Zero means the
// day's allowance is used up or enough runs are already in flight. The day
// is counted in UTC.
export async function webRunsLeft(): Promise<number> {
  const { rows } = await db.query<{ today: number; running: number }>(
    `SELECT count(*) FILTER (
              WHERE created_at >= date_trunc('day', now())
            )::int AS today,
            count(*) FILTER (
              WHERE status = 'running'
                AND created_at > now() - interval '30 minutes'
            )::int AS running
       FROM runs
      WHERE source = 'web'`,
  );
  const { today, running } = rows[0];
  if (running >= WEB_RUNS_AT_ONCE) return 0;
  return Math.max(0, WEB_RUNS_PER_DAY - today);
}

// Called at the top of each step. In "new || old" the old value wins when
// both have the same key, so a retried step keeps its original start time.
export async function enterStage(runId: string, stage: StageId): Promise<void> {
  await db.query(
    `INSERT INTO runs (run_id, stage, stage_started)
     VALUES ($1, $2, jsonb_build_object('queue', now(), $2::text, now()))
     ON CONFLICT (run_id) DO UPDATE SET
       stage = EXCLUDED.stage,
       stage_started =
         jsonb_build_object($2::text, now()) || runs.stage_started`,
    [runId, stage],
  );
}

// Called once the feed has been read and the episode is known.
export async function describeRun(
  runId: string,
  episode: { id: string; show: string; title: string; publishedAt: string },
): Promise<void> {
  await db.query(
    `UPDATE runs
        SET episode_id = $2, show = $3, title = $4, published_at = $5
      WHERE run_id = $1`,
    [runId, episode.id, episode.show, episode.title, episode.publishedAt],
  );
}

export async function finishRun(runId: string): Promise<void> {
  await db.query(
    `UPDATE runs
        SET status = 'done', finished_at = COALESCE(finished_at, now())
      WHERE run_id = $1`,
    [runId],
  );
}

export async function failRun(runId: string, error: string): Promise<void> {
  await db.query(
    `UPDATE runs
        SET status = 'failed', error = $2,
            finished_at = COALESCE(finished_at, now())
      WHERE run_id = $1`,
    [runId, error],
  );
}

// What the home page shows: runs in flight, runs that finished in the last
// few seconds (so the bar is seen reaching the end), and recent failures.
// A run that has been "running" for over 30 minutes is treated as abandoned.
//
// "now" is the database's clock. The browser measures elapsed time against
// it, so a laptop with a wrong clock still shows correct timers.
export async function getVisibleRuns(): Promise<{ now: string; runs: Run[] }> {
  // One row comes back: the clock, and the runs gathered into a JSON array.
  const { rows } = await db.query<{ now: string; runs: Run[] }>(
    `SELECT now() AS now,
            COALESCE(json_agg(visible ORDER BY visible."createdAt"), '[]') AS runs
       FROM (
         SELECT run_id AS "runId", status, stage,
                stage_started AS "stageStarted",
                episode_id AS "episodeId", show, title,
                published_at::text AS "publishedAt", error,
                finished_at AS "finishedAt", created_at AS "createdAt"
           FROM runs
          WHERE (status = 'running'
                 AND created_at > now() - interval '30 minutes')
             OR (status = 'done'
                 AND finished_at > now() - interval '8 seconds')
             OR (status = 'failed'
                 AND finished_at > now() - interval '15 minutes')
       ) AS visible`,
  );
  return rows[0];
}
