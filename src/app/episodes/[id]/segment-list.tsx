"use client";

// A Client Component: it needs state for the filter, so it runs in the
// browser. It sits at the leaf of the tree and receives plain data (segments)
// from its Server Component parent.

import { useLayoutEffect, useRef, useState } from "react";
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

  // The dark highlight is one element that slides between the buttons. The
  // buttons have different widths, so its position and width are measured
  // from the selected button instead of being hard-coded.
  const [highlight, setHighlight] = useState<{
    left: number;
    width: number;
  } | null>(null);
  const groupRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const measure = () => {
      const selected = group.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (selected) {
        setHighlight({ left: selected.offsetLeft, width: selected.offsetWidth });
      }
    };
    // A ResizeObserver calls back once when it starts observing, and again
    // whenever the group changes size (a font finishing loading, a rotated
    // phone), so the highlight never drifts off its button.
    const observer = new ResizeObserver(measure);
    observer.observe(group);
    return () => observer.disconnect();
  }, [filter]);

  const visible = segments.filter((segment) => {
    if (filter === "all") return true;
    if (filter === "content") return segment.type === "content";
    return segment.type !== "content";
  });

  return (
    <div className="mt-3">
      <div
        ref={groupRef}
        role="group"
        aria-label="Filter the transcript"
        className="relative inline-flex max-w-full overflow-x-auto rounded-full border border-zinc-200 p-1 dark:border-zinc-800"
      >
        {highlight && (
          <span
            aria-hidden
            className="absolute inset-y-1 left-0 rounded-full bg-zinc-900 ease-spring motion-safe:transition-[transform,width] motion-safe:duration-300 dark:bg-zinc-100"
            style={{
              width: highlight.width,
              transform: `translateX(${highlight.left}px)`,
            }}
          />
        )}
        {filters.map((option) => {
          const selected = filter === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => setFilter(option.value)}
              className={`relative shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-sm transition-colors ${
                selected
                  ? // Before the first measurement there is no highlight yet,
                    // so the selected button paints its own background.
                    `text-white dark:text-zinc-900 ${highlight ? "" : "bg-zinc-900 dark:bg-zinc-100"}`
                  : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {/* key={filter} remounts the list on each change, which replays the
          fade-in. */}
      <ul key={filter} className="mt-4 space-y-4 motion-safe:animate-rise">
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
