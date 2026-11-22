# Podcast Insights

Turns podcast episodes into fast, searchable web pages: a summary, chapters, a filterable transcript, and a **sponsor report** that shows where every ad read ran and for how long.

**Live:** https://podcast-insights-six.vercel.app · built with Next.js 16 on Vercel

<img src="docs/episode-page.png" alt="Episode page with summary, chapters, sponsor report, and transcript" width="600">

*The episode page, showing sample data.*

## Who it's for

A podcast network has three recurring problems:

| Problem today | What this does |
|---|---|
| Audio isn't searchable, so episodes get almost no search traffic | Each episode gets its own fast page with a summary, transcript, and page metadata |
| Producers write chapter markers by hand | Chapters come from the detected segment boundaries |
| A sponsor asks "Did my read run, and where?" and someone listens back | The sponsor report lists every read with its position (pre-roll, mid-roll, or post-roll), start time, length, and the classifier's confidence |

The app works with transcripts and timestamps. It never re-hosts or edits the audio. Demo episodes will be recordings I make myself, so the test data has known correct answers.

## Status

This is being built in steps. Done so far:

- [x] Episode list and episode pages (chapters, sponsor report, filterable transcript), using sample data
- [x] Static page shell with streamed episode content, and per-episode cache tags
- [x] Deployed on Vercel from GitHub, with a preview URL for every branch
- [x] Lint runs on Vercel CI (beta) for every push, through a Turborepo task tagged `ci`

Next:

- [ ] Store episodes in Postgres (Neon) and audio in Vercel Blob
- [ ] Transcribe through AI Gateway
- [ ] Classify segments with structured output, and compare models on accuracy and cost against a hand-labeled test episode
- [ ] Run processing as a durable Vercel Workflow, triggered by a Cron job that checks RSS feeds
- [ ] Refresh only the affected page when an episode finishes processing, and serve chapters as Podcasting 2.0 `chapters.json`
- [ ] Token check in `proxy.ts`, Firewall rate limiting, and Speed Insights

## Architecture

```mermaid
flowchart LR
  subgraph pipeline["Processing pipeline (planned)"]
    cron["Vercel Cron<br/>checks RSS feeds"] --> wf["Vercel Workflow<br/>one durable run per episode"]
    wf --> blob[("Vercel Blob<br/>original audio")]
    wf --> stt["AI Gateway<br/>speech-to-text"]
    wf --> llm["AI Gateway<br/>segment classification"]
    wf --> db[("Postgres<br/>episodes and segments")]
    wf --> tag["revalidateTag<br/>for that episode"]
  end
  subgraph site["Episode site (built)"]
    cdn["Vercel CDN"] --> app["Next.js 16<br/>static shell + streamed content"]
  end
  db --> app
  tag -. refreshes .-> cdn
```

## How the pages render

The app uses **Cache Components** and **Partial Prefetching**, both on by default in Next.js 16.4.

- **The episode page is a static shell plus streamed content.** The page component never reads the URL. The back link and loading skeleton form a shell shared by every episode, so links load instantly. The episode itself loads inside a `<Suspense>` boundary.
- **Episode data is cached and tagged.** `getEpisode()` uses `'use cache'` and tags each result `episode-<id>`. When the pipeline finishes an episode, it will refresh just that page with `revalidateTag()` instead of redeploying the site.
- **Only two small components run in the browser.** The transcript filter and the correct/wrong buttons on each sponsor read need state, so they are Client Components. Everything else renders on the server and sends no JavaScript, including the loading spinner and the floating section bar, which are plain CSS and anchor links.
- **Each episode has its own title and description** through `generateMetadata`, so search results show the episode, not the site name.

What the build produces:

```
○ /                    15m   1y    static
◐ /episodes/[id]                   partial prerender: shell for episodes added later
○ /episodes/ep-001     15m   1y    fully prerendered at build time
```

Observed on the production deployment:

- The first request for an episode returns `x-vercel-cache: PRERENDER` (the copy built at deploy time). The next returns `HIT` from the CDN, served from the Portland edge location (`pdx1`).
- Browsers get `cache-control: public, max-age=0, must-revalidate`. The CDN caches the page, and browsers always check back, so a refreshed episode never sits stale in someone's browser.

## Decisions and tradeoffs

**Instant shell, at the cost of a soft 404.** Because the shell is sent before the app knows whether an episode exists, an unknown URL such as `/episodes/nope` shows the 404 page with a `noindex` tag but returns HTTP 200. The alternative is to prerender only known episodes and reject everything else. That would also hide newly processed episodes until the next deploy, which defeats the point of the pipeline.

**Refresh on demand, not only on a timer.** The pipeline knows exactly when an episode changes, so it will clear that one tag. The default 15-minute cache lifetime stays as a safety net.

**Lessons from running a similar pipeline at home.** I've run an open-source tool on my home server that transcribes podcasts and detects ad segments. Several design choices here come from problems I hit with it:

| What went wrong there | Design choice for this app |
|---|---|
| Re-downloading an episode returned different ads, so cut points calculated on the old transcript landed in the wrong place | Keep the original audio in Blob, so reprocessing is repeatable |
| A stale ETag made podcast apps receive "304 Not Modified" and miss reprocessed episodes | Derive cache validators from the actual content |
| Requests without a token pushed a shared rate limiter into backoff, so valid clients got 429 errors | Check the token first, then rate-limit per token |
| Switching LLM providers broke on provider-specific parameters, and smaller models missed ad boundaries | Route models through AI Gateway, and score each model against labeled test episodes before switching |
| The model setting lived in two places and drifted apart | Keep one source of truth for runtime configuration |

## Run it locally

Requires Node.js 20 or later.

```bash
npm install
npm run dev        # http://localhost:3000
```

Later steps call Vercel services. To use them locally, link the project and pull its environment variables:

```bash
vercel link
vercel env pull    # writes .env.local, including a short-lived VERCEL_OIDC_TOKEN
```

## Project layout

```
src/
  app/
    page.tsx                         episode list
    episodes/[id]/page.tsx           static shell, Suspense boundary, static params, metadata
    episodes/[id]/episode-details.tsx   summary, chapters, sponsor report (Server Component)
    episodes/[id]/segment-list.tsx      transcript filter with a sliding highlight (Client Component)
    episodes/[id]/feedback-buttons.tsx  correct/wrong buttons on each sponsor read (Client Component)
  components/
    spinner.tsx                      loading indicator (CSS only)
    floating-nav.tsx                 floating bar that jumps between sections (CSS only)
  lib/
    episodes.ts                      data access ('use cache' + cacheTag) and types
    format.ts                        time and date formatting
```
