"use client";

// The only Client Component on the page: it needs state for the filter
// buttons, so it runs in the browser. It sits at the leaf of the tree and
// receives plain data (segments) from its Server Component parent.

import { useState } from "react";
import type { Segment, SegmentType } from "@/lib/episodes";
import { formatTime } from "@/lib/format";

const filters = [
  { value: "all", label: "Everything" },
  { value: "content", label: "Content" },
  { value: "ads", label: "Sponsors and promos" },
] as const;

type Filter = (typeof filters)[number]["value"];

const badgeStyles: Record<SegmentType, string> = {
  content: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  sponsor: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  cross_promo: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
  self_promo:
    "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300",
};

const badgeLabels: Record<SegmentType, string> = {
  content: "Content",
  sponsor: "Sponsor",
  cross_promo: "Cross-promo",
  self_promo: "Self-promo",
};

export function SegmentList({ segments }: { segments: Segment[] }) {
  const [filter, setFilter] = useState<Filter>("all");

  const visible = segments.filter((segment) => {
    if (filter === "all") return true;
    if (filter === "content") return segment.type === "content";
    return segment.type !== "content";
  });

  return (
    <div className="mt-3">
      <div className="flex gap-2">
        {filters.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setFilter(option.value)}
            className={`rounded-full border px-3 py-1 text-sm ${
              filter === option.value
                ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                : "border-zinc-300 text-zinc-600 hover:border-zinc-500 dark:border-zinc-700 dark:text-zinc-400"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <ul className="mt-4 space-y-4">
        {visible.map((segment) => (
          <li key={segment.start} className="flex gap-3">
            <span className="w-14 shrink-0 pt-0.5 font-mono text-sm text-zinc-500">
              {formatTime(segment.start)}
            </span>
            <div>
              <span
                className={`rounded px-2 py-0.5 text-xs font-medium ${badgeStyles[segment.type]}`}
              >
                {badgeLabels[segment.type]}
                {segment.type !== "content" && ` · ${segment.label}`}
              </span>
              <p className="mt-1 leading-7">{segment.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
