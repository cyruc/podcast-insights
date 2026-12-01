// POST /api/process starts a processing run for one episode of a feed.
//
// Each run costs money (transcription and a model call), so the route needs
// a shared secret. In the customer's setup this call would come from their
// publishing system when a new episode goes live.

import { start } from "workflow/api";
import { queueRun } from "@/lib/runs";
import { processEpisode } from "@/workflows/process-episode";

export async function POST(request: Request) {
  const secret = process.env.PIPELINE_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // `episode` is a position in the feed (0 is the newest) or an episode id.
  const { feedUrl, episode = 0 } = await request.json();
  if (
    typeof feedUrl !== "string" ||
    (typeof episode !== "number" && typeof episode !== "string")
  ) {
    return Response.json(
      { error: "Send { feedUrl: string, episode?: number | string }" },
      { status: 400 },
    );
  }

  // start() returns as soon as the run is queued; the work continues in the
  // background and survives this request ending.
  const run = await start(processEpisode, [feedUrl, episode]);
  // Record the run so the home page can show it as queued straight away.
  await queueRun(run.runId, "api");
  return Response.json({ runId: run.runId }, { status: 202 });
}
