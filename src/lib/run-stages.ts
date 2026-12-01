// The stages a processing run moves through, in order. This file has no
// database code, so the browser can import it too.

export const STAGES = [
  { id: "queue", label: "Queue", doing: "Waiting to start" },
  { id: "feed", label: "Read feed", doing: "Reading the feed" },
  { id: "copy", label: "Copy to S3", doing: "Copying the audio to S3" },
  { id: "transcribe", label: "Transcribe", doing: "Transcribing the audio" },
  { id: "analyze", label: "Analyze", doing: "Finding chapters and sponsors" },
  { id: "save", label: "Save", doing: "Saving the report" },
] as const;

export type StageId = (typeof STAGES)[number]["id"];

export type RunStatus = "running" | "done" | "failed";

export type Run = {
  runId: string;
  status: RunStatus;
  stage: StageId; // the stage it is in, or the one it failed in
  stageStarted: Partial<Record<StageId, string>>; // ISO times
  episodeId: string | null; // null until the feed has been read
  show: string | null;
  title: string | null;
  publishedAt: string | null; // ISO date
  error: string | null;
  finishedAt: string | null; // ISO time
};

// Runs started from the form on the home page are open to anyone, and each
// one costs money, so they are limited. Runs started through the
// authenticated API are not counted.
export const WEB_RUNS_PER_DAY = 10;
export const WEB_RUNS_AT_ONCE = 2;
