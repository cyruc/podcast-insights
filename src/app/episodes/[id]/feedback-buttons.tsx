"use client";

// A Client Component: it remembers which button was pressed, so it runs in
// the browser. One copy renders per sponsor read.
//
// For now the answer lives only in this component's state and is lost on
// reload. Once episodes are stored in Postgres, a press will save a verdict
// row, and those rows become labeled data for scoring the classifier.

import { useState } from "react";

type Verdict = "correct" | "wrong";

const base =
  "grid size-7 place-items-center rounded-full border transition-colors";
const idle =
  "border-zinc-300 text-zinc-500 hover:border-zinc-500 hover:text-zinc-900 dark:border-zinc-700 dark:hover:border-zinc-500 dark:hover:text-zinc-100";
// motion-safe:animate-pop replays each time the class is added, which gives
// the small bounce on press.
const chosen: Record<Verdict, string> = {
  correct:
    "motion-safe:animate-pop border-emerald-600 bg-emerald-600 text-white",
  wrong: "motion-safe:animate-pop border-rose-600 bg-rose-600 text-white",
};

export function FeedbackButtons({ sponsor }: { sponsor: string }) {
  const [verdict, setVerdict] = useState<Verdict | null>(null);

  // Pressing the selected button again clears the answer.
  const choose = (next: Verdict) =>
    setVerdict((current) => (current === next ? null : next));

  return (
    <span
      role="group"
      aria-label={`Is the ${sponsor} detection correct?`}
      className="inline-flex gap-1"
    >
      <button
        type="button"
        aria-pressed={verdict === "correct"}
        aria-label="Correct"
        title="This is a sponsor read"
        onClick={() => choose("correct")}
        className={`${base} ${verdict === "correct" ? chosen.correct : idle}`}
      >
        <svg viewBox="0 0 24 24" aria-hidden className="size-3.5 fill-none stroke-current stroke-[3]">
          <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <button
        type="button"
        aria-pressed={verdict === "wrong"}
        aria-label="Wrong"
        title="This is not a sponsor read"
        onClick={() => choose("wrong")}
        className={`${base} ${verdict === "wrong" ? chosen.wrong : idle}`}
      >
        <svg viewBox="0 0 24 24" aria-hidden className="size-3.5 fill-none stroke-current stroke-[3]">
          <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
        </svg>
      </button>
    </span>
  );
}
