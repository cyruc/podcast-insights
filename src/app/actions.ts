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

  let runId: string;
  try {
    if ((await webRunsLeft()) === 0) {
      return {
        error: "The demo's run allowance is used up for now. Try again later.",
      };
    }
    runId = (await start(processEpisode, [feedUrl])).runId;
  } catch (error) {
    // The visitor gets a message in the form instead of an error page. The
    // cause is in the function logs.
    console.error("Could not start a run", error);
    return {
      error:
        "We couldn't start that run, and nothing was processed. Please try again in a moment.",
    };
  }

  try {
    await queueRun(runId);
  } catch (error) {
    // The run has started. Its first step records it, so the card appears a
    // moment later than usual.
    console.error("Could not record the queued run", error);
  }
  return { startedRunId: runId };
}
