import { notFound } from "next/navigation";
import { adPosition, getEpisode } from "@/lib/episodes";
import { FloatingNav } from "@/components/floating-nav";
import { formatDate, formatTime } from "@/lib/format";
import { FeedbackButtons } from "./feedback-buttons";
import { SegmentList } from "./segment-list";

// A Server Component: it runs only on the server and sends no JavaScript to
// the browser. Only the two interactive parts ship JS: SegmentList (the
// transcript filter) and FeedbackButtons (the check and cross on each
// sponsor read).
export async function EpisodeDetails({
  params,
}: Pick<PageProps<"/episodes/[id]">, "params">) {
  const { id } = await params;
  const episode = await getEpisode(id);
  if (!episode) notFound();

  const chapters = episode.segments.filter((s) => s.type === "content");
  const sponsorReads = episode.segments.filter((s) => s.type === "sponsor");

  return (
    // The scroll-mt-* classes stop a section's heading from sitting flush
    // against the top of the window after a jump from the floating bar.
    <article id="summary" className="mt-6 scroll-mt-6">
      <p className="text-sm text-zinc-500">
        {episode.show} · {formatDate(episode.publishedAt)} ·{" "}
        {formatTime(episode.durationSec)}
      </p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">
        {episode.title}
      </h1>
      <p className="mt-4 leading-7 text-zinc-700 dark:text-zinc-300">
        {episode.summary}
      </p>

      <section id="chapters" className="mt-10 scroll-mt-6">
        <h2 className="text-lg font-semibold">Chapters</h2>
        <ol className="mt-3 space-y-1">
          {chapters.map((chapter) => (
            <li key={chapter.start} className="flex gap-3">
              <span className="w-14 shrink-0 font-mono text-sm text-zinc-500">
                {formatTime(chapter.start)}
              </span>
              <span>{chapter.label}</span>
            </li>
          ))}
        </ol>
      </section>

      <section id="sponsors" className="mt-10 scroll-mt-6">
        <h2 className="text-lg font-semibold">Sponsor report</h2>
        {sponsorReads.length === 0 ? (
          <p className="mt-3 text-zinc-500">No sponsor reads detected.</p>
        ) : (
          // On a phone the six columns are wider than the screen, so the
          // table scrolls sideways inside this wrapper instead of pushing the
          // whole page wider.
          <div className="mt-3 overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-sm [&_td]:pr-4 [&_th]:pr-4">
              <thead className="text-zinc-500">
                <tr>
                  <th className="py-2 font-medium">Sponsor</th>
                  <th className="py-2 font-medium">Position</th>
                  <th className="py-2 font-medium">Starts</th>
                  <th className="py-2 font-medium">Length</th>
                  <th className="py-2 font-medium">Confidence</th>
                  <th className="py-2 font-medium">Correct?</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {sponsorReads.map((read) => (
                  <tr key={read.start}>
                    <td className="py-2">{read.label}</td>
                    <td className="py-2">
                      {adPosition(read, episode.durationSec)}
                    </td>
                    <td className="py-2 font-mono">{formatTime(read.start)}</td>
                    <td className="py-2 font-mono">
                      {formatTime(read.end - read.start)}
                    </td>
                    <td className="py-2">
                      {read.confidence !== undefined
                        ? `${Math.round(read.confidence * 100)}%`
                        : "—"}
                    </td>
                    <td className="py-2">
                      <FeedbackButtons sponsor={read.label} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section id="transcript" className="mt-10 scroll-mt-6">
        <h2 className="text-lg font-semibold">Transcript</h2>
        <SegmentList segments={episode.segments} />
      </section>

      {/* Rendered here, not in the page shell, so the bar only appears for
          an episode that exists. */}
      <FloatingNav />
    </article>
  );
}
