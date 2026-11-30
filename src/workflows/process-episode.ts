// The episode-processing workflow:
// feed -> audio from S3 -> transcript -> chapters and sponsors -> database.
//
// "use workflow" makes this function durable. It only decides the order of
// the steps; the real work happens in steps.ts. If a deployment or a model
// call fails halfway, the run continues from the last finished step.

import type { Episode, Segment } from "@/lib/episodes";
import {
  analyzeTranscript,
  readFeed,
  saveEpisode,
  transcribeAudio,
  type TranscriptLine,
} from "./steps";

export async function processEpisode(
  feedUrl: string,
  episodeRef: number | string, // position in the feed, or an episode id
): Promise<{ id: string; title: string }> {
  "use workflow";

  const episode = await readFeed(feedUrl, episodeRef);
  const { durationSec, lines } = await transcribeAudio(episode.audioKey);
  const analysis = await analyzeTranscript(episode, lines);

  // The model only chooses boundaries and labels. The words shown on the page
  // are copied from the transcript by time range, so the model cannot invent
  // a quote that was never said.
  const segments: Segment[] = analysis.segments.map((segment) => ({
    ...segment,
    text: excerpt(lines, segment.start, segment.end),
  }));

  const result: Episode = {
    id: episode.id,
    show: episode.show,
    title: episode.title,
    publishedAt: episode.publishedAt,
    durationSec,
    summary: analysis.summary,
    segments,
  };
  await saveEpisode(result);

  return { id: result.id, title: result.title };
}

// The first few hundred characters spoken between two timestamps.
function excerpt(lines: TranscriptLine[], start: number, end: number): string {
  const text = lines
    .filter((line) => line.start >= start && line.start < end)
    .map((line) => line.text)
    .join(" ");
  return text.length > 400 ? `${text.slice(0, 400)}…` : text;
}
