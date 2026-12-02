// Creates the episodes and runs tables and loads the two sample episodes.
// Safe to run more than once.
//
//   vercel env pull .env.local
//   node --env-file=.env.local scripts/setup-db.mjs

import { readFile } from "node:fs/promises";
import pg from "pg";
import { sampleEpisodes } from "../src/lib/sample-episodes.ts";

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

await db.query(
  await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"),
);

for (const episode of sampleEpisodes) {
  await db.query(
    `INSERT INTO episodes (id, show, title, published_at, duration_sec, summary, segments)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (id) DO NOTHING`,
    [
      episode.id,
      episode.show,
      episode.title,
      episode.publishedAt,
      episode.durationSec,
      episode.summary,
      JSON.stringify(episode.segments),
    ],
  );
}

const { rows } = await db.query("SELECT id, title FROM episodes ORDER BY id");
console.table(rows);
await db.end();
