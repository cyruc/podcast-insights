# Podcast Insights

Sponsor reports for podcast episodes. Each episode gets a page with a summary, chapters, a transcript you can filter, and every sponsor read with its start time and length.

It's built for a podcast network that keeps its audio and show catalog in AWS. Vercel runs the processing and the site. The data stays where it is.

- Demo: https://podcast-insights-six.vercel.app
- Proposal: https://podcast-insights-six.vercel.app/proposal

<img src="docs/episode-page.png" alt="Episode page with summary, chapters, sponsor report, and transcript" width="600">

## Why

When a sponsor asks "did my read run, and where?", someone at the network listens back to the episode to find out. Chapter markers are written by hand too. This does both automatically, a couple of minutes after an episode publishes.

## How it works

```mermaid
flowchart LR
  subgraph aws["Stays in AWS"]
    audio[("Audio")]
    db[("Postgres")]
  end
  subgraph vercel["Runs on Vercel"]
    wf["Workflow"]
    gw["AI Gateway"]
    app["Next.js site"]
  end
  audio --> wf
  wf --> gw
  wf --> db
  db --> app
  wf -. refreshes pages .-> app
```

Each episode is one workflow run with four steps:

1. Read the show's RSS feed and pick the episode.
2. Transcribe the audio with ElevenLabs Scribe v2, which returns a timestamp for every word.
3. Have GPT-5 mini write a summary and mark each stretch as content, sponsor read, cross-promotion, or self-promotion.
4. Save the result to Postgres and refresh the cached pages for that episode.

A 33-minute episode takes about 80 seconds.

The code is in [`src/workflows`](src/workflows). `process-episode.ts` sets the order and `steps.ts` does the work.

## What stays in AWS

The audio and the catalog database. They are the network's systems of record and other tools already read from them, so moving them would add risk and no benefit.

The demo database is Postgres in AWS us-east-1, reached with the standard `pg` driver over TLS. Pointing the app at RDS means changing `DATABASE_URL` and nothing else.

## What runs on Vercel

**Workflows** runs the pipeline. Each step's result is saved, so when the analysis step fails it is retried on its own and the transcription isn't paid for twice.

**AI Gateway**, called through the AI SDK, handles both model calls. There are no provider keys in the project, because a deployment signs in with its own short-lived token. Changing a model means editing one string in `steps.ts`.

**Next.js Cache Components** serves the pages. Episode data is cached and tagged, and the pipeline's last step clears the tag, so a new report shows up without a redeploy.

## Design decisions

- The model returns time ranges and labels, never quotes. The text on the page is copied from the transcript by timestamp, so it can't contain words nobody said.
- The model's answer is checked against a schema before anything is saved.
- Saving overwrites the episode's row, which makes retries and reprocessing safe.
- The episode page sends a shared static shell first and streams the episode in. The cost is that an unknown episode URL shows the 404 page with a 200 status. Prerendering only known episodes would fix that, but new episodes wouldn't appear until the next deploy.
- Runs start from an authenticated `POST /api/process`. Polling feeds on a schedule would be the next step.

## Limitations

- Accuracy hasn't been scored against hand-labeled episodes yet.
- The demo downloads audio from the public feed. Ads inserted at download time can differ between downloads, so production should read the master file from S3.
- The database connection uses a stored password. Production should use short-lived AWS credentials through OIDC.
- Each step uses one model with no fallback. If the provider is down, the step retries three times and then fails.
- The longest episode tested is 33 minutes.

## Running it

You need Node.js 20 or later, the Vercel CLI, and a Postgres database.

```bash
npm install
vercel link
vercel env pull                                    # writes .env.local
node --env-file=.env.local scripts/setup-db.mjs    # creates the table and two sample episodes
npm run dev
```

To process an episode, post a feed URL to a deployment. Index 0 is the first episode in the feed.

```bash
curl -X POST https://<deployment>/api/process \
  -H "Authorization: Bearer $PIPELINE_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"feedUrl": "https://example.com/feed.xml", "episodeIndex": 0}'
```

Two environment variables are required: `DATABASE_URL` and `PIPELINE_SECRET`.
