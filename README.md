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

Each episode is one workflow run with five steps:

1. Read the show's RSS feed for the episode's title and date.
2. Make sure the audio is in the S3 bucket. The network's publishing system puts the master file there, and then this step does nothing. In the demo, an episode that isn't there yet is copied in from the podcast host.
3. Transcribe the file from S3 with ElevenLabs Scribe v2, which returns a timestamp for every word.
4. Have GPT-5 mini write a summary and mark each stretch as content, sponsor read, cross-promotion, or self-promotion.
5. Save the result to Postgres and refresh the cached pages for that episode.

A 33-minute episode takes about 80 seconds.

The home page has a box for a feed address, which starts a run for that show's newest episode. While a run is in flight, the home page shows it with a progress bar and the time each step took. Each step records its stage in a small `runs` table, and the page checks that table every two seconds. A failed run stays on the page with the reason.

The code is in [`src/workflows`](src/workflows). `process-episode.ts` sets the order and `steps.ts` does the work.

## What stays in AWS

The audio and the catalog database. They are the network's systems of record and other tools already read from them, so moving them would add risk and no benefit.

The audio sits in a private S3 bucket, and there is no AWS key in this project. Vercel gives each deployment a short-lived OIDC token. AWS trades that token for temporary credentials under a role that can read and add files in the one bucket, and cannot delete them or reach anything else. The transcription provider gets a link to a single file that expires after 15 minutes. See [`src/lib/s3.ts`](src/lib/s3.ts).

The demo database is Postgres in AWS us-east-1, reached with the standard `pg` driver over TLS. Pointing the app at RDS means changing `DATABASE_URL` and nothing else.

## What runs on Vercel

**Workflows** runs the pipeline. Each step's result is saved, so when the analysis step fails it is retried on its own and the transcription isn't paid for twice.

**AI Gateway**, called through the AI SDK, handles both model calls. There are no provider keys in the project, because a deployment signs in with its own short-lived token. Changing a model means editing one string in `steps.ts`.

**Next.js Cache Components** serves the pages. Episode data is cached and tagged, and the pipeline's last step clears the tag, so a new report shows up without a redeploy.

## Design decisions

- The model returns time ranges and labels, never quotes. The text on the page is copied from the transcript by timestamp, so it can't contain words nobody said.
- The model's answer is checked against a schema before anything is saved.
- Saving overwrites the episode's row, which makes retries and reprocessing safe.
- Progress is read from a table, not streamed from the workflow. The home page has to find runs it did not start, so it needs a list of them either way, and one mechanism is simpler than two. The cost is a handful of small writes per run in the customer's database and a delay of up to two seconds.
- The episode page sends a shared static shell first and streams the episode in. The cost is that an unknown episode URL shows the 404 page with a 200 status. Prerendering only known episodes would fix that, but new episodes wouldn't appear until the next deploy.
- Runs start from an authenticated `POST /api/process`, or from the box on the home page. The box is open to anyone, so it is limited to 10 runs a day and 2 at once. Polling feeds on a schedule would be the next step.
- Feed and audio addresses typed into the box are fetched by the server, so each request, and each redirect it follows, is refused unless it goes to a public address.
- A file copied from the podcast host has the ads that were inserted on that download. A sponsor report built from it describes that copy, not what every listener heard. The master file in the bucket doesn't have this problem.

## Limitations

- Accuracy hasn't been scored against hand-labeled episodes yet.
- The database connection still uses a stored password. With RDS it would use the same short-lived credentials as S3.
- The bucket is in us-west-2 and the database is in us-east-1. A customer with a data residency rule would want both in one region.
- Each step uses one model with no fallback. If the provider is down, the step retries three times and then fails.
- The longest episode tested is 33 minutes.

## Running it

You need Node.js 20 or later, the Vercel CLI, a Postgres database, and an S3 bucket with an IAM role that trusts your Vercel team's OIDC issuer.

```bash
npm install
vercel link
vercel env pull                                    # writes .env.local
node --env-file=.env.local scripts/setup-db.mjs    # creates the tables and two sample episodes
npm run dev
```

To process an episode, paste a feed address into the box on the home page, or post a feed URL to a deployment. `episode` is a position in the feed (0 is the newest) or an episode id. If the audio isn't already in the bucket at `show/date-title.mp3`, it is copied there from the feed.

```bash
curl -X POST https://<deployment>/api/process \
  -H "Authorization: Bearer $PIPELINE_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"feedUrl": "https://example.com/feed.xml", "episode": 0}'
```

Environment variables: `DATABASE_URL`, `PIPELINE_SECRET`, and for S3 `AWS_ROLE_ARN`, `AWS_REGION` and `AWS_S3_BUCKET`.
