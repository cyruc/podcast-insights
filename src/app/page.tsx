import Link from "next/link";
import { getEpisodes } from "@/lib/episodes";
import { formatDate, formatTime } from "@/lib/format";
import { ProcessingRuns } from "./processing-runs";

export default async function Home() {
  const episodes = await getEpisodes();

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16 font-sans">
      <h1 className="text-3xl font-semibold tracking-tight">Podcast Insights</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Transcripts, chapters, and sponsor reports, generated for every episode.
      </p>
      <Link href="/proposal" className="mt-4 inline-block text-sm text-zinc-500 hover:underline">
        Read the proposal →
      </Link>

      {/* Live: shows runs in flight and renders nothing when there are none. */}
      <ProcessingRuns />

      <ul className="mt-10 divide-y divide-zinc-200 dark:divide-zinc-800">
        {episodes.map((episode) => (
          <li key={episode.id} className="py-5">
            <Link href={`/episodes/${episode.id}`} className="group block">
              <p className="text-sm text-zinc-500">
                {episode.show} · {formatDate(episode.publishedAt)} ·{" "}
                {formatTime(episode.durationSec)}
              </p>
              <h2 className="mt-1 text-lg font-medium group-hover:underline">
                {episode.title}
              </h2>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
