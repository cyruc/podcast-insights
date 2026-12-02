// The episode-processing workflow:
// feed -> audio into S3 -> transcript -> chapters and sponsors -> database.
//
// "use workflow" makes this function durable. It only decides the order of
// the steps; the real work happens in steps.ts. If a deployment or a model
// call fails halfway, the run continues from the last finished step.

import { getWorkflowMetadata } from "workflow";
import type { Episode, Segment } from "@/lib/episodes";
import {
  analyzeTranscript,
  copyAudioToS3,
  markRunFailed,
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

  // Each step gets the run's id so it can record its progress.
  const { workflowRunId: runId } = getWorkflowMetadata();

  try {
    const episode = await readFeed(runId, feedUrl, episodeRef);
    await copyAudioToS3(runId, episode);
    const { durationSec, lines } = await transcribeAudio(runId, episode.audioKey);
    const analysis = await analyzeTranscript(runId, episode, lines);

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
    await saveEpisode(runId, result);

    return { id: result.id, title: result.title };
  } catch (error) {
    // The run is over. Record the reason for the progress card, then rethrow
    // so the run is still marked failed in the Vercel dashboard.
    await markRunFailed(
      runId,
      error instanceof Error ? error.message : String(error),
    );
    throw error;
  }
}

// The first few hundred characters spoken between two timestamps.
function excerpt(lines: TranscriptLine[], start: number, end: number): string {
  const text = lines
    .filter((line) => line.start >= start && line.start < end)
    .map((line) => line.text)
    .join(" ");
  return text.length > 400 ? `${text.slice(0, 400)}…` : text;
}
