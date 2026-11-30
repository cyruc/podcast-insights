import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getEpisode, getEpisodes } from "@/lib/episodes";
import { Spinner } from "@/components/spinner";
import { EpisodeDetails } from "./episode-details";

// Prerender every known episode at build time. With cacheComponents on, this
// must return at least one id.
export async function generateStaticParams() {
  const episodes = await getEpisodes();
  return episodes.map((episode) => ({ id: episode.id }));
}

export async function generateMetadata({
  params,
}: PageProps<"/episodes/[id]">): Promise<Metadata> {
  const { id } = await params;
  const episode = await getEpisode(id);
  if (!episode) return {};
  return { title: episode.title, description: episode.summary };
}

// The page itself never awaits params. Everything outside <Suspense> is the
// shared App Shell, which loads instantly for any episode link. The
// URL-specific part streams in inside the boundary.
export default function EpisodePage({ params }: PageProps<"/episodes/[id]">) {
  return (
    // pb-28 leaves room at the bottom so the floating bar never covers text.
    <main className="mx-auto w-full max-w-3xl px-6 pt-16 pb-28 font-sans">
      <div className="flex justify-between text-sm text-zinc-500">
        <Link href="/" className="hover:underline">
          ← All episodes
        </Link>
        <Link href="/proposal" className="hover:underline">
          Proposal
        </Link>
      </div>
      <Suspense fallback={<EpisodeSkeleton />}>
        <EpisodeDetails params={params} />
      </Suspense>
    </main>
  );
}

function EpisodeSkeleton() {
  return (
    <div className="mt-6">
      <Spinner label="Loading episode" />
      <div className="mt-4 animate-pulse space-y-4">
        <div className="h-8 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
        <div className="h-24 rounded bg-zinc-200 dark:bg-zinc-800" />
      </div>
    </div>
  );
}
