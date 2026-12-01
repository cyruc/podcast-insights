"use server";

// Server Actions for the home page. The browser calls these like functions,
// and they run on the server.

import { start } from "workflow/api";
import { queueRun, webRunsLeft } from "@/lib/runs";
import { processEpisode } from "@/workflows/process-episode";

export type StartRunState = {
  error?: string;
  // Changes on every successful start, so the page knows to look for the
  // new run straight away.
  startedRunId?: string;
};

// Starts a run for the newest episode of a feed. Anyone can call this, so
// it checks the daily allowance first.
export async function startRun(
  _previous: StartRunState,
  form: FormData,
): Promise<StartRunState> {
  const feedUrl = String(form.get("feedUrl") ?? "").trim();

  let parsed: URL | undefined;
  try {
    parsed = new URL(feedUrl);
  } catch {
    // Handled below.
  }
  if (!parsed || parsed.protocol !== "https:" || feedUrl.length > 2000) {
    return { error: "Enter a feed address that starts with https://" };
  }

  if ((await webRunsLeft()) === 0) {
    return {
      error: "The demo's run allowance is used up for now. Try again later.",
    };
  }

  // 0 is the newest episode in the feed.
  const run = await start(processEpisode, [feedUrl, 0]);
  await queueRun(run.runId, "web");
  return { startedRunId: run.runId };
}
