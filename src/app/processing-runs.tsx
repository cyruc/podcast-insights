"use client";

// The live part of the home page: a box for starting a run from a feed
// address, and one card per run in flight with a progress bar and the time
// each stage took.
//
// A Client Component, because it asks /api/runs for fresh data every few
// seconds. The rest of the home page stays cached. When a run finishes, it
// asks Next.js to re-render the page so the new episode appears in the list.

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { formatDate } from "@/lib/format";
import { STAGES, WEB_RUNS_PER_DAY, type Run } from "@/lib/run-stages";
import { startRun, type StartRunState } from "./actions";

const ACTIVE_POLL_MS = 2000; // while something is running
const IDLE_POLL_MS = 5000; // while waiting for a run to start

type Snapshot = {
  runs: Run[];
  // Database clock minus this browser's clock, so timers do not depend on
  // the viewer's clock being right.
  clockOffsetMs: number;
  // How many more runs the form may start; null until the first check.
  runsLeft: number | null;
};

export function ProcessingRuns() {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<Snapshot>({
    runs: [],
    clockOffsetMs: 0,
    runsLeft: null,
  });
  const [nowMs, setNowMs] = useState(0);
  const runningIds = useRef(new Set<string>());
  // Lets the form ask for an immediate check after it starts a run.
  const checkNow = useRef<() => void>(() => {});

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    async function poll() {
      clearTimeout(timer);
      let active = false;
      try {
        const response = await fetch("/api/runs", { cache: "no-store" });
        if (!response.ok) throw new Error(`Status ${response.status}`);
        const data: { now: string; runs: Run[]; runsLeft: number } =
          await response.json();
        if (stopped) return;

        const running = new Set(
          data.runs.filter((run) => run.status === "running").map((run) => run.runId),
        );
        // A run that was running last time and is not now has just finished,
        // so the cached episode list is out of date.
        const justEnded = [...runningIds.current].some((id) => !running.has(id));
        runningIds.current = running;
        if (justEnded) router.refresh();

        setSnapshot({
          runs: data.runs,
          clockOffsetMs: new Date(data.now).getTime() - Date.now(),
          runsLeft: data.runsLeft,
        });
        setNowMs(Date.now());
        active = data.runs.some((run) => run.status !== "failed");
      } catch {
        // A failed check is not worth showing; the next one will try again.
      }
      // No checks while the tab is in the background.
      if (!stopped && !document.hidden) {
        timer = setTimeout(poll, active ? ACTIVE_POLL_MS : IDLE_POLL_MS);
      }
    }

    const onVisibility = () => {
      if (!document.hidden) poll();
    };
    document.addEventListener("visibilitychange", onVisibility);
    checkNow.current = poll;
    poll();

    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [router]);

  // Tick once a second so the active stage's timer counts up between checks.
  const hasRunning = snapshot.runs.some((run) => run.status === "running");
  useEffect(() => {
    if (!hasRunning) return;
    const ticker = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(ticker);
  }, [hasRunning]);

  return (
    <div className="mt-10">
      <StartRunForm
        runsLeft={snapshot.runsLeft}
        onStarted={() => checkNow.current()}
      />

      {snapshot.runs.length > 0 && (
        <section aria-label="Episodes being processed" className="mt-8">
          <h2 className="text-sm font-medium text-zinc-500">Processing</h2>
          <ul className="mt-3 space-y-3">
            {snapshot.runs.map((run) => (
              <li key={run.runId}>
                <RunCard
                  run={run}
                  serverNowMs={nowMs + snapshot.clockOffsetMs}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// Feeds a visitor can try without looking one up.
const EXAMPLE_FEEDS = [
  { show: "Darknet Diaries", url: "https://feeds.megaphone.fm/darknetdiaries" },
  { show: "Radiolab", url: "https://feeds.simplecast.com/EmVW7VGp" },
  { show: "Prof G Markets", url: "https://feeds.megaphone.fm/profgmarkets" },
  { show: "Prof G Pod", url: "https://feeds.megaphone.fm/WWO6655869236" },
];

// The box for starting a run. Submitting it calls the startRun Server
// Action; useActionState gives back the action's answer and whether it is
// still in flight.
function StartRunForm({
  runsLeft,
  onStarted,
}: {
  runsLeft: number | null;
  onStarted: () => void;
}) {
  const [state, submit, pending] = useActionState<StartRunState, FormData>(
    startRun,
    {},
  );

  // A new run id means a run was just queued, so look for it now instead of
  // waiting for the next scheduled check.
  useEffect(() => {
    if (state.startedRunId) onStarted();
    // onStarted is a new function on every render; only the id matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.startedRunId]);

  const usedUp = runsLeft === 0;
  // Held in state so the example buttons can fill the box.
  const [feedUrl, setFeedUrl] = useState("");

  return (
    <form
      action={submit}
      className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
    >
      <label htmlFor="feedUrl" className="text-sm font-medium">
        Process the latest episode of a podcast
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id="feedUrl"
          name="feedUrl"
          type="url"
          required
          placeholder="https://example.com/feed.xml"
          value={feedUrl}
          onChange={(event) => setFeedUrl(event.target.value)}
          className="min-w-0 flex-1 rounded-md border border-zinc-300 bg-transparent px-3 py-2 text-sm outline-none focus:border-zinc-500 dark:border-zinc-700"
        />
        <button
          type="submit"
          disabled={pending || usedUp}
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {pending ? "Starting…" : "Process"}
        </button>
      </div>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
        Or try one:
        {EXAMPLE_FEEDS.map((feed) => (
          <button
            key={feed.url}
            type="button"
            onClick={() => setFeedUrl(feed.url)}
            className="rounded-full border border-zinc-300 px-2.5 py-1 text-zinc-700 transition-colors hover:border-zinc-500 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-zinc-500"
          >
            {feed.show}
          </button>
        ))}
      </p>
      {state.error && (
        <p role="alert" className="mt-2 text-sm text-rose-700 dark:text-rose-400">
          {state.error}
        </p>
      )}
      <p className="mt-2 text-xs text-zinc-500">
        Paste a show&apos;s RSS feed address. The audio is copied into the S3
        bucket, standing in for your publishing system, and then processed.
        {runsLeft !== null &&
          (usedUp
            ? " No demo runs are available right now."
            : ` ${runsLeft} of ${WEB_RUNS_PER_DAY} demo runs left today.`)}
      </p>
    </form>
  );
}

function RunCard({ run, serverNowMs }: { run: Run; serverNowMs: number }) {
  const current = STAGES.findIndex((stage) => stage.id === run.stage);
  const failed = run.status === "failed";
  const done = run.status === "done";

  // The bar reaches the middle of the current stage, and the end when done.
  const progress = done ? 1 : (current + 0.5) / STAGES.length;

  const status = done
    ? "Done"
    : failed
      ? `Failed: ${run.error ?? "unknown error"}`
      : `${STAGES[current]?.doing ?? "Working"}…`;

  return (
    <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <p className="text-sm text-zinc-500">
        {run.show ?? "New episode"}
        {run.publishedAt && ` · ${formatDate(run.publishedAt)}`}
      </p>
      <p className="mt-1 text-lg font-medium">
        {run.title ?? "Reading the feed…"}
      </p>

      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        aria-label="Processing progress"
        className="mt-4 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${
            failed ? "bg-rose-600" : done ? "bg-emerald-600" : "bg-blue-600"
          }`}
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      <ol className="mt-3 grid grid-cols-6 gap-1 text-center text-xs">
        {STAGES.map((stage, index) => {
          const state =
            done || index < current
              ? "finished"
              : index > current
                ? "waiting"
                : failed
                  ? "failed"
                  : "active";
          return (
            <li key={stage.id} className={stageColor[state]}>
              <span aria-hidden className="block text-sm leading-5">
                {stageMark[state]}
              </span>
              <span className="block font-medium">{stage.label}</span>
              <span className="block font-mono tabular-nums text-zinc-500">
                {stageTime(run, index, state, serverNowMs)}
              </span>
            </li>
          );
        })}
      </ol>

      <p
        role="status"
        className={`mt-3 text-sm ${
          failed ? "text-rose-700 dark:text-rose-400" : "text-zinc-500"
        }`}
      >
        {status}
      </p>
    </div>
  );
}

type StageState = "finished" | "active" | "failed" | "waiting";

const stageMark: Record<StageState, string> = {
  finished: "✓",
  active: "●",
  failed: "✕",
  waiting: "○",
};

const stageColor: Record<StageState, string> = {
  finished: "text-emerald-700 dark:text-emerald-400",
  active: "text-blue-600 dark:text-blue-400",
  failed: "text-rose-700 dark:text-rose-400",
  waiting: "text-zinc-400 dark:text-zinc-600",
};

// How long a stage took, or has taken so far. A stage ends when the next
// one starts; the last stage ends when the run does.
function stageTime(
  run: Run,
  index: number,
  state: StageState,
  serverNowMs: number,
): string {
  const startedAt = run.stageStarted[STAGES[index].id];
  if (!startedAt || state === "waiting") return " ";

  const nextStartedAt = STAGES.slice(index + 1)
    .map((stage) => run.stageStarted[stage.id])
    .find(Boolean);
  const endedAt =
    nextStartedAt ?? run.finishedAt ?? (state === "active" ? null : startedAt);
  const endMs = endedAt ? new Date(endedAt).getTime() : serverNowMs;
  const seconds = Math.max(0, (endMs - new Date(startedAt).getTime()) / 1000);

  if (seconds >= 60) {
    const whole = Math.floor(seconds);
    return `${Math.floor(whole / 60)}m ${String(whole % 60).padStart(2, "0")}s`;
  }
  // Finished stages show tenths, because several take under a second.
  return state === "active" || seconds >= 10
    ? `${Math.floor(seconds)}s`
    : `${seconds.toFixed(1)}s`;
}
