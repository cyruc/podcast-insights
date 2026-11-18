import { cacheTag } from "next/cache";

export type SegmentType = "content" | "sponsor" | "cross_promo" | "self_promo";

export type Segment = {
  start: number; // seconds
  end: number;
  type: SegmentType;
  label: string; // chapter title for content, sponsor or show name otherwise
  text: string; // transcript excerpt
  confidence?: number; // set by the classifier for non-content segments
};

export type Episode = {
  id: string;
  show: string;
  title: string;
  publishedAt: string; // ISO date
  durationSec: number;
  summary: string;
  segments: Segment[];
};

// Hard-coded for step 1. Later steps replace this with Postgres rows written
// by the processing workflow.
const episodes: Episode[] = [
  {
    id: "ep-001",
    show: "Field Notes",
    title: "Why short-lived credentials beat a vault full of keys",
    publishedAt: "2026-11-18",
    durationSec: 600,
    summary:
      "A walk through what goes wrong when long-lived API keys sit in environment files, how short-lived credentials limit the damage, and how OIDC lets a workload prove who it is without a stored secret.",
    segments: [
      {
        start: 0,
        end: 35,
        type: "sponsor",
        label: "Acme Vault",
        text: "This episode is brought to you by Acme Vault. Rotate every secret automatically, and never paste a key into Slack again.",
        confidence: 0.97,
      },
      {
        start: 35,
        end: 150,
        type: "content",
        label: "Cold open: the key in the env file",
        text: "Every breach story I hear starts the same way: a key that was supposed to be temporary, sitting in a .env file for three years.",
      },
      {
        start: 150,
        end: 270,
        type: "content",
        label: "What a short-lived credential actually is",
        text: "A short-lived credential is issued for one task and expires on its own, so a leaked copy is worth minutes, not years.",
      },
      {
        start: 270,
        end: 330,
        type: "sponsor",
        label: "Northwind Hosting",
        text: "Quick break. Northwind Hosting gives you managed Postgres in every region. Use code FIELD for two months free.",
        confidence: 0.91,
      },
      {
        start: 330,
        end: 480,
        type: "content",
        label: "OIDC in plain English",
        text: "OIDC lets a deployment say: I am this project, in this environment, and here is a signed token to prove it.",
      },
      {
        start: 480,
        end: 520,
        type: "cross_promo",
        label: "The Latency Show",
        text: "If you like this show, check out The Latency Show, where we take apart one slow website every week.",
        confidence: 0.84,
      },
      {
        start: 520,
        end: 600,
        type: "content",
        label: "Wrap-up and what's next",
        text: "Next week: what happens when the thing asking for credentials is an AI agent instead of a person.",
      },
    ],
  },
  {
    id: "ep-002",
    show: "Field Notes",
    title: "Edge or region: where should your code run?",
    publishedAt: "2026-11-25",
    durationSec: 420,
    summary:
      "Why running everything at the edge can make a page slower, and a simple rule for splitting work between the edge and the region next to your database.",
    segments: [
      {
        start: 0,
        end: 120,
        type: "content",
        label: "The latency math nobody does",
        text: "One database round trip across a continent costs more than the edge ever saved you.",
      },
      {
        start: 120,
        end: 160,
        type: "sponsor",
        label: "Acme Vault",
        text: "Acme Vault: short-lived database credentials for every function, issued in milliseconds.",
        confidence: 0.95,
      },
      {
        start: 160,
        end: 360,
        type: "content",
        label: "A simple rule for splitting work",
        text: "Routing, redirects, and auth checks at the edge. Anything that talks to your data runs next to your data.",
      },
      {
        start: 360,
        end: 420,
        type: "self_promo",
        label: "Field Notes newsletter",
        text: "We put the diagrams from this episode in the newsletter. Link is in the show notes.",
        confidence: 0.78,
      },
    ],
  },
];

// 'use cache' makes these results part of the prerendered output. The tags let
// the processing workflow refresh one episode later with revalidateTag().
export async function getEpisodes(): Promise<Episode[]> {
  "use cache";
  cacheTag("episodes");
  return episodes;
}

export async function getEpisode(id: string): Promise<Episode | undefined> {
  "use cache";
  cacheTag(`episode-${id}`);
  return episodes.find((episode) => episode.id === id);
}

export type AdPosition = "pre-roll" | "mid-roll" | "post-roll";

export function adPosition(segment: Segment, durationSec: number): AdPosition {
  if (segment.start < 60) return "pre-roll";
  if (segment.end > durationSec - 60) return "post-roll";
  return "mid-roll";
}
