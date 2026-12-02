// Steps for the episode-processing workflow.
//
// A step is a normal Node.js function marked with "use step". The Workflow SDK
// saves each step's return value, so if a later step fails, the workflow
// resumes from the saved result and does not pay for transcription twice.
// Steps are retried up to 3 times by default; FatalError skips the retries.

import { createHash } from "node:crypto";
import { generateText, Output, transcribe } from "ai";
import { XMLParser } from "fast-xml-parser";
import { revalidateTag } from "next/cache";
import { FatalError } from "workflow";
import { z } from "zod";
import { db } from "@/lib/db";
import type { Episode } from "@/lib/episodes";
import { fetchPublic } from "@/lib/fetch-public";
import { describeRun, enterStage, failRun, finishRun } from "@/lib/runs";
import { audioExists, putAudio, signedAudioUrl } from "@/lib/s3";

// Model IDs are plain strings because the AI SDK sends them through Vercel
// AI Gateway by default. Swapping a model is a one-line change here, with no
// new SDK and no new API key. On Vercel the gateway is authenticated with the
// deployment's OIDC token, so there is no key stored in the project.
const TRANSCRIPTION_MODEL = "elevenlabs/scribe-v2";
const ANALYSIS_MODEL = "openai/gpt-5-mini";

export type FeedEpisode = {
  id: string;
  show: string;
  title: string;
  publishedAt: string; // ISO date
  audioKey: string; // where the audio file lives in the S3 bucket
  audioUrl?: string; // the podcast host's copy, used if the bucket has none
};

// The parts of a feed <item> this code reads.
type FeedItem = {
  title?: string;
  pubDate?: string;
  guid?: string | { "#text"?: string };
  enclosure?: { "@_url"?: string };
};

export type TranscriptLine = {
  start: number; // seconds
  end: number;
  text: string;
};

// Step 1: read the show's RSS feed and pick one episode.
// The feed is the public interface of the customer's existing podcast host,
// so nothing has to change on their side for this to work. The feed supplies
// the episode's details; the audio itself comes from S3 in step 2.
//
// `episode` is either a position in the feed (0 is the newest) or an episode
// id. Positions shift every time a new episode publishes, so an id is the
// stable way to ask for a specific one.
export async function readFeed(
  runId: string,
  feedUrl: string,
  episode: number | string,
): Promise<FeedEpisode> {
  "use step";
  // Every step starts by recording its stage, which is what the progress
  // bar on the home page reads.
  await enterStage(runId, "feed");

  if (!feedUrl.startsWith("https://")) {
    throw new FatalError("Feed URL must start with https://");
  }

  // The feed URL can come from the form on the home page, so it is fetched
  // with the check that refuses addresses inside the hosting network.
  const response = await fetchPublic(feedUrl);
  if (!response.ok) {
    // A plain Error is retried, which is right for a feed that is briefly down.
    throw new Error(`Feed request failed with status ${response.status}`);
  }

  const parser = new XMLParser({ ignoreAttributes: false });
  const channel = parser.parse(await response.text())?.rss?.channel;
  // A feed with one episode parses to an object, not an array.
  const items: FeedItem[] = [channel?.item ?? []].flat();

  // The feed's guid never changes for an episode, so an id derived from it
  // means processing the same episode twice updates one row instead of
  // creating a duplicate.
  const idOf = (item: FeedItem) => {
    const guid =
      typeof item.guid === "object" ? item.guid["#text"] : item.guid;
    return createHash("sha256")
      .update(String(guid ?? item.enclosure?.["@_url"]))
      .digest("hex")
      .slice(0, 12);
  };

  const item =
    typeof episode === "number"
      ? items[episode]
      : items.find((candidate) => idOf(candidate) === episode);
  if (!item) {
    throw new FatalError(`No episode "${episode}" in this feed`);
  }

  const show = String(channel.title);
  const title = String(item.title);
  const publishedAt = new Date(item.pubDate ?? "").toISOString().slice(0, 10);

  const id = idOf(item);
  // From here the progress card can show the episode's name.
  await describeRun(runId, { id, show, title, publishedAt });

  return {
    id,
    show,
    title,
    publishedAt,
    // The bucket's naming convention: show/date-title.mp3, for example
    // today-explained/2026-11-22-the-rise-of-kidults.mp3
    audioKey: `${slug(show)}/${publishedAt}-${slug(title)}.mp3`,
    audioUrl: item.enclosure?.["@_url"],
  };
}

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// The largest audio file the copy step will accept. About two and a half
// hours at a typical podcast bitrate.
const MAX_AUDIO_BYTES = 150 * 1024 * 1024;

// Step 2: make sure the episode's audio is in the S3 bucket.
//
// In the customer's setup their publishing system puts the master file in
// the bucket, and this step finds it there and does nothing. For an episode
// that is not in the bucket, it stands in for that system: it downloads the
// podcast host's copy and stores it under the bucket's naming convention.
// The host's copy has whatever ads were inserted on this download, so its
// sponsor report describes this copy and not every listener's.
export async function copyAudioToS3(
  runId: string,
  episode: FeedEpisode,
): Promise<void> {
  "use step";
  await enterStage(runId, "copy");

  if (await audioExists(episode.audioKey)) return;
  if (!episode.audioUrl) {
    throw new FatalError(
      `No audio file at ${episode.audioKey} in the S3 bucket, and the feed has no audio link`,
    );
  }

  const response = await fetchPublic(episode.audioUrl);
  if (!response.ok || !response.body) {
    throw new Error(`Audio download failed with status ${response.status}`);
  }

  // Count the bytes as they arrive; the size the server states up front can
  // be missing or wrong.
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_AUDIO_BYTES) {
      await reader.cancel();
      throw new FatalError("The audio file is larger than 150 MB");
    }
    chunks.push(value);
  }

  await putAudio(episode.audioKey, Buffer.concat(chunks));
}

// Step 3: turn the audio into text with timestamps.
// This is the slow, paid step, which is why it is its own step: once it has
// succeeded, its result is saved and never recomputed for this run.
//
// The audio is read from the S3 bucket, never straight from the podcast
// host, so every run of an episode works from the same stored file.
export async function transcribeAudio(
  runId: string,
  audioKey: string,
): Promise<{
  durationSec: number;
  lines: TranscriptLine[];
}> {
  "use step";
  await enterStage(runId, "transcribe");

  if (!(await audioExists(audioKey))) {
    // Retrying will not make the file appear, so skip the retries.
    throw new FatalError(`No audio file at ${audioKey} in the S3 bucket`);
  }

  // The link is created inside this step and never returned, so it is not
  // saved in the workflow's history.
  const result = await transcribe({
    model: TRANSCRIPTION_MODEL,
    audio: new URL(await signedAudioUrl(audioKey)),
  });

  // Chapters and sponsor reads are time ranges, so a transcript without
  // timestamps is useless here. Fail loudly instead of guessing times.
  if (result.segments.length === 0) {
    throw new FatalError(
      `${TRANSCRIPTION_MODEL} returned no timestamped segments`,
    );
  }

  const lines = groupIntoSentences(
    result.segments.map((segment) => ({
      start: segment.startSecond,
      end: segment.endSecond,
      text: segment.text,
    })),
  );

  return {
    durationSec: Math.round(result.durationInSeconds ?? lines.at(-1)!.end),
    lines,
  };
}

// Some models return one segment per word. Sentences are easier for the
// language model to read and make the prompt much shorter, so words are
// joined until a sentence ends (or 30 seconds pass without punctuation).
function groupIntoSentences(pieces: TranscriptLine[]): TranscriptLine[] {
  const lines: TranscriptLine[] = [];
  let current: TranscriptLine | null = null;

  for (const piece of pieces) {
    if (!current) {
      if (piece.text.trim() === "") continue; // skip leading whitespace
      current = { ...piece };
    } else {
      current.text += piece.text;
      current.end = piece.end;
    }

    const sentenceEnded = /[.?!]["')\]]?\s*$/.test(current.text);
    if (sentenceEnded || current.end - current.start > 30) {
      lines.push(tidy(current));
      current = null;
    }
  }
  if (current) lines.push(tidy(current));
  return lines;
}

function tidy(line: TranscriptLine): TranscriptLine {
  return {
    start: Math.round(line.start),
    end: Math.round(line.end),
    text: line.text.replace(/\s+/g, " ").trim(),
  };
}

// The shape the language model must return. The AI SDK validates the reply
// against this schema and throws if it does not match.
const analysisSchema = z.object({
  summary: z.string().describe("Two or three sentences on what is discussed"),
  segments: z.array(
    z.object({
      start: z.number().describe("Start time in seconds, from the transcript"),
      end: z.number().describe("End time in seconds, from the transcript"),
      type: z.enum(["content", "sponsor", "cross_promo", "self_promo"]),
      label: z
        .string()
        .describe("Chapter title for content; sponsor or show name otherwise"),
      confidence: z
        .number()
        .min(0)
        .max(1)
        .describe("How sure you are about the type, from 0 to 1"),
    }),
  ),
});

export type Analysis = z.infer<typeof analysisSchema>;

// Step 4: split the transcript into chapters and promotional segments.
export async function analyzeTranscript(
  runId: string,
  episode: FeedEpisode,
  lines: TranscriptLine[],
): Promise<Analysis> {
  "use step";
  await enterStage(runId, "analyze");

  // Each line is prefixed with its start time so the model can copy real
  // timestamps instead of estimating them.
  const transcript = lines
    .map((line) => `[${line.start}] ${line.text}`)
    .join("\n");

  const { output } = await generateText({
    model: ANALYSIS_MODEL,
    output: Output.object({ schema: analysisSchema }),
    system: [
      "You segment podcast transcripts for the publisher's ad sales team.",
      "Cover the whole episode with segments that do not overlap.",
      "Types: sponsor = a paid ad for another company; cross_promo = promoting",
      "a different podcast; self_promo = the show promoting itself (newsletter,",
      "merch, reviews, live events); content = everything else, split into",
      "chapters by topic.",
      "Use only timestamps that appear in the transcript.",
    ].join(" "),
    prompt: `Show: ${episode.show}\nEpisode: ${episode.title}\n\n${transcript}`,
  });

  return output;
}

// Step 5: save the result and refresh the cached pages.
export async function saveEpisode(
  runId: string,
  episode: Episode,
): Promise<void> {
  "use step";
  await enterStage(runId, "save");

  // ON CONFLICT makes this step safe to retry: a second attempt overwrites
  // the same row with the same data.
  await db.query(
    `INSERT INTO episodes
       (id, show, title, published_at, duration_sec, summary, segments)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (id) DO UPDATE SET
       show = EXCLUDED.show,
       title = EXCLUDED.title,
       published_at = EXCLUDED.published_at,
       duration_sec = EXCLUDED.duration_sec,
       summary = EXCLUDED.summary,
       segments = EXCLUDED.segments,
       updated_at = now()`,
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

  // Pages are cached, so tell Next.js which cached data is now out of date:
  // the episode list and this one episode. No redeploy is needed.
  // expire: 0 means the next visitor waits for fresh data instead of seeing
  // the old list once more.
  revalidateTag("episodes", { expire: 0 });
  revalidateTag(`episode-${episode.id}`, { expire: 0 });

  // Marked done last, so the home page only refreshes its list once the
  // new episode is there to be read.
  await finishRun(runId);
}

// Runs only when the workflow gives up: a step threw a FatalError or used
// all its retries. It records why, so the progress card can show the reason.
export async function markRunFailed(
  runId: string,
  message: string,
): Promise<void> {
  "use step";
  await failRun(runId, message);
}
