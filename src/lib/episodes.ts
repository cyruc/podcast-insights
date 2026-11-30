import { cacheTag } from "next/cache";
import { db } from "./db";

export type SegmentType = "content" | "sponsor" | "cross_promo" | "self_promo";

export type Segment = {
  start: number; // seconds
  end: number;
  type: SegmentType;
  label: string; // chapter title for content, sponsor or show name otherwise
  text: string; // transcript excerpt
  confidence?: number; // set by the classifier for non-content segments
};

export type Episode = {
  id: string;
  show: string;
  title: string;
  publishedAt: string; // ISO date
  durationSec: number;
  summary: string;
  segments: Segment[];
};

// Episodes are rows in Postgres, written by the processing workflow
// (src/workflows). The columns are listed once here so both queries match.
const COLUMNS = `
  id, show, title, summary, segments,
  published_at::text AS "publishedAt",
  duration_sec AS "durationSec"`;

// 'use cache' makes these results part of the prerendered output, so a page
// view does not query the database. The tags let the workflow refresh the
// list and one episode with revalidateTag() when it saves new results.
export async function getEpisodes(): Promise<Episode[]> {
  "use cache";
  cacheTag("episodes");
  const { rows } = await db.query<Episode>(
    `SELECT ${COLUMNS} FROM episodes ORDER BY published_at DESC`,
  );
  return rows;
}

export async function getEpisode(id: string): Promise<Episode | undefined> {
  "use cache";
  cacheTag(`episode-${id}`);
  const { rows } = await db.query<Episode>(
    `SELECT ${COLUMNS} FROM episodes WHERE id = $1`,
    [id],
  );
  return rows[0];
}

export type AdPosition = "pre-roll" | "mid-roll" | "post-roll";

export function adPosition(segment: Segment, durationSec: number): AdPosition {
  if (segment.start < 60) return "pre-roll";
  if (segment.end > durationSec - 60) return "post-roll";
  return "mid-roll";
}
