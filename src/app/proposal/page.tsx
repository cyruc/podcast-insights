import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

// The customer-facing proposal. It is a Server Component with no data
// fetching, so Next.js prerenders it at build time and it ships no
// JavaScript of its own. Each numbered section is one screen tall, so the
// page can be stepped through like slides in a live presentation.

export const metadata: Metadata = {
  title: "Proposal",
  description:
    "Sponsor reports for every episode, without moving audio or the catalog out of AWS.",
};

const DEMO_EPISODE = "/episodes/b5905200ea97";
const REPO_URL = "https://github.com/cyruc/podcast-insights";

const sections = [
  { id: "problem", label: "Problem" },
  { id: "architecture", label: "Architecture" },
  { id: "choices", label: "Vercel choices" },
  { id: "demo", label: "Demo" },
  { id: "rollout", label: "Rollout" },
  { id: "measures", label: "Measures" },
  { id: "risks", label: "Risks" },
  { id: "tooling", label: "Tooling" },
];

const choices = [
  {
    name: "Workflows",
    job: "Runs the four processing steps for each episode.",
    why: "Each step saves its result. If analysis fails, only analysis is retried, and the transcription already paid for is kept.",
    tradeoff:
      "A new programming model for your team to learn, and one more place to look when a run fails.",
  },
  {
    name: "AI Gateway with the AI SDK",
    job: "Makes the two model calls: ElevenLabs Scribe v2 for a timestamped transcript, then GPT-5 mini to label each segment.",
    why: "There are no provider keys to store or rotate, and both models are on one bill. Changing a model is a one-line change, with no new vendor contract.",
    tradeoff:
      "Model calls leave AWS. If you need them to stay, Bedrock can sit behind the gateway as a provider.",
  },
  {
    name: "Next.js Cache Components",
    job: "Serves the episode pages.",
    why: "Pages are served from cache and refresh the moment a new report is saved, so there is no rebuild and no stale page.",
    tradeoff:
      "Caching is explicit, so each new data source needs a decision about how fresh it must be.",
  },
];

const rollout = [
  {
    step: "Preview",
    text: "Every change gets its own preview deployment. Your producers review real reports there before anything reaches listeners or advertisers.",
  },
  {
    step: "Validate",
    text: "Run the pipeline on a set of episodes your producers have already labeled by hand, and compare the results against those labels.",
  },
  {
    step: "Canary",
    text: "Turn it on for one show. Your ad sales team keeps the manual process running alongside for two weeks.",
  },
  {
    step: "Cutover",
    text: "Add the remaining shows in groups, once accuracy and cost per episode hold at the agreed targets.",
  },
  {
    step: "Rollback",
    text: "The previous deployment stays live, so going back is one click. No data has moved, so there is nothing to migrate back.",
  },
];

const measures = [
  {
    metric: "Time from publish to sponsor report",
    from: "Days",
    to: "Under 5 minutes",
  },
  {
    metric: "Producer hours spent listening for ad reads",
    from: "About 60 a week",
    to: "Spot checks only",
  },
  {
    metric: "Sponsor segments found correctly",
    from: "Not measured",
    to: "90% or better",
  },
  {
    metric: "Processing cost per episode",
    from: "Staff time",
    to: "Under $0.50",
  },
  {
    metric: "Audio and catalog data moved out of AWS",
    from: "",
    to: "None",
  },
];

const risks = [
  {
    title: "Accuracy is not yet measured.",
    text: "The pipeline runs end to end, but its results have not been scored against hand-labeled episodes. That scoring is the first job of the pilot.",
  },
  {
    title: "The report covers the master file only.",
    text: "Ads inserted at download time differ between listeners and are not in the master. Reporting on those needs the ad server's delivery logs.",
  },
  {
    title: "Long episodes are untested.",
    text: "The longest episode processed so far is 33 minutes. Episodes of two hours or more need a test before they are promised.",
  },
  {
    title: "One model per step today.",
    text: "If a model provider has an outage, the step retries and then fails. A fallback model is the next change to make.",
  },
  {
    title: "The database still uses a password.",
    text: "S3 access already uses short-lived credentials. With RDS, the database would use the same method, over a private network path.",
  },
];

export default function ProposalPage() {
  return (
    <>
      <main className="mx-auto w-full max-w-4xl px-6 pb-28 font-sans">
        <header className="flex min-h-screen flex-col justify-center py-24">
          <Eyebrow>Proposal · Podcast network on AWS</Eyebrow>
          <h1 className="mt-6 max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-6xl">
            A sponsor report for every episode, minutes after it publishes.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">
            Vercel runs the processing and the web pages. Your audio and your
            catalog stay in AWS, where they are today.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              href={DEMO_EPISODE}
              target="_blank"
              className="rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200"
            >
              Open the live demo
            </Link>
            <a
              href={REPO_URL}
              className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-medium transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
            >
              View the code
            </a>
          </div>
          <dl className="mt-16 grid max-w-2xl grid-cols-3 gap-6 border-t border-zinc-200 pt-8 dark:border-zinc-800">
            <Stat value="80 sec" label="to process a 33-minute episode" />
            <Stat value="$0.12" label="transcription cost for that episode" />
            <Stat value="0" label="systems moved out of AWS" />
          </dl>
        </header>

        <Section id="problem" number={1} title="The problem">
          <Lead>
            Your advertisers ask where their ad ran and what was said. Today
            the only way you can answer is to have a producer listen to the
            episode.
          </Lead>
          <div className="mt-10 grid gap-8 sm:grid-cols-2">
            <Block heading="Where you are today">
              <Draft /> You run about 40 shows and publish 120 new episodes a
              week. Your audio masters live in Amazon S3. Your show catalog
              lives in Postgres on Amazon RDS.
            </Block>
            <Block heading="What it costs you">
              <Draft /> About 30 minutes of producer time per episode, or 60
              hours a week. Reports reach your advertisers days late, and you
              negotiate renewals without proof of delivery.
            </Block>
            <Block heading="What you asked for">
              Find every sponsor read, promotion and chapter in every episode
              automatically, and show it on a page your ad sales team can
              send to an advertiser.
            </Block>
            <Block heading="The constraint">
              Your audio and your catalog do not move. Other systems depend
              on them, and your AWS commitment is already signed.
            </Block>
          </div>
        </Section>

        <Section id="architecture" number={2} title="Current and target architecture">
          <Lead>
            Vercel is added beside your existing platform. Nothing you run
            in AWS is replaced.
          </Lead>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <Lane title="Today" note="Everything in AWS, with a person in the middle">
              <Node name="Amazon S3" detail="Audio masters" />
              <Node name="Producer" detail="Listens and writes notes by hand" muted />
              <Node name="Postgres on RDS" detail="Show and episode catalog" />
            </Lane>
            <Lane title="Proposed" note="Vercel does the work; AWS keeps the data">
              <Node name="Amazon S3" detail="Audio masters" stays />
              <Node
                name="Vercel Workflow"
                detail="Read feed → transcribe → analyze → save"
                accent
              />
              <Node name="AI Gateway" detail="Transcription and analysis models" accent />
              <Node name="Postgres on AWS" detail="Catalog, plus the new reports" stays />
              <Node name="Next.js on Vercel" detail="Episode pages for your ad sales team" accent />
            </Lane>
          </div>
          <div className="mt-10 grid gap-8 sm:grid-cols-2">
            <Block heading="What stays in AWS, and why">
              Your audio in S3 and your catalog in Postgres. They are your
              systems of record, your other teams read from them, and moving
              them adds risk without adding value.
            </Block>
            <Block heading="How Vercel reaches your data">
              No AWS key is stored in Vercel. Each deployment gets a
              short-lived identity token, and AWS trades it for temporary
              credentials that can read and add files in the audio bucket, and
              nothing else. The database is
              reached over a standard encrypted Postgres connection.
            </Block>
          </div>
        </Section>

        <Section id="choices" number={3} title="Vercel choices">
          <Lead>
            Three products, each chosen for one job. Compute runs on Fluid
            Compute, which bills for active CPU and not for time spent waiting
            on a model.
          </Lead>
          <div className="mt-10 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {choices.map((choice) => (
              <div key={choice.name} className="grid gap-4 py-6 sm:grid-cols-[14rem_1fr]">
                <div>
                  <h3 className="font-medium">{choice.name}</h3>
                  <p className="mt-1 text-sm text-zinc-500">{choice.job}</p>
                </div>
                <dl className="space-y-3 text-sm">
                  <Pair term="Why">{choice.why}</Pair>
                  <Pair term="Trade-off">{choice.tradeoff}</Pair>
                </dl>
              </div>
            ))}
          </div>
        </Section>

        <Section id="demo" number={4} title="Working demo">
          <Lead>
            A real episode, read from S3, processed by the pipeline on Vercel
            and saved to Postgres in AWS.
          </Lead>
          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            <DemoLink
              href={DEMO_EPISODE}
              title="A processed episode"
              text="Summary, chapters, sponsor reads and transcript excerpts with timestamps."
            />
            <DemoLink
              href="/"
              title="All episodes"
              text="New episodes appear here when the pipeline saves them, with no redeploy."
            />
          </div>
          <ol className="mt-10 grid gap-6 text-sm sm:grid-cols-5">
            <Step n={1} title="Read the feed">
              Fetch the show&apos;s RSS feed for the episode&apos;s title and
              date.
            </Step>
            <Step n={2} title="Find the audio">
              Your publishing system puts the master file in S3. In this
              demo, an episode that is not there yet is copied in from the
              podcast host.
            </Step>
            <Step n={3} title="Transcribe">
              The file is read from S3. ElevenLabs Scribe v2, through AI
              Gateway, returns the text with a timestamp for every word.
            </Step>
            <Step n={4} title="Analyze">
              GPT-5 mini, through AI Gateway, picks time ranges and labels
              them as content, sponsor or promotion. The quoted text is
              copied from the transcript, so it cannot invent what was said.
            </Step>
            <Step n={5} title="Save">
              Write the report to Postgres and refresh the cached pages. Each
              step also records its progress, which the home page shows live.
            </Step>
          </ol>
          <p className="mt-8 text-sm text-zinc-500">
            To start a run yourself, paste a show&apos;s feed address into the
            box on the{" "}
            <Link href="/" className="underline">
              home page
            </Link>
            . It is limited to 10 runs a day.
          </p>
        </Section>

        <Section id="rollout" number={5} title="Rollout plan">
          <Lead>
            One show first, with the manual process running alongside until
            the numbers hold.
          </Lead>
          <ol className="mt-10 space-y-6">
            {rollout.map((item, index) => (
              <li key={item.step} className="grid grid-cols-[2.5rem_1fr] gap-4">
                <span className="font-mono text-sm text-zinc-400">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-medium">{item.step}</h3>
                  <p className="mt-1 text-zinc-600 dark:text-zinc-400">{item.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="measures" number={6} title="Success measures">
          <Lead>
            Targets to agree before the pilot starts, and to check before
            each rollout step. <Draft />
          </Lead>
          <table className="mt-10 w-full text-left text-sm">
            <thead className="text-zinc-500">
              <tr className="border-b border-zinc-200 dark:border-zinc-800">
                <th className="py-3 pr-4 font-normal">Measure</th>
                <th className="py-3 pr-4 font-normal">Today</th>
                <th className="py-3 font-normal">Target</th>
              </tr>
            </thead>
            <tbody>
              {measures.map((row) => (
                <tr key={row.metric} className="border-b border-zinc-200 dark:border-zinc-800">
                  <td className="py-4 pr-4">{row.metric}</td>
                  <td className="py-4 pr-4 text-zinc-500">{row.from}</td>
                  <td className="py-4 font-medium">{row.to}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>

        <Section id="risks" number={7} title="Known limitations and risks">
          <Lead>What you should know before kickoff.</Lead>
          <ul className="mt-10 space-y-6">
            {risks.map((risk) => (
              <li key={risk.title}>
                <h3 className="font-medium">{risk.title}</h3>
                <p className="mt-1 text-zinc-600 dark:text-zinc-400">{risk.text}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="tooling" number={8} title="Development tooling and AI validation">
          <Lead>
            Which tools built this, and how the AI output was checked.
          </Lead>
          <div className="mt-10 grid gap-8 sm:grid-cols-2">
            <Block heading="Tools">
              Claude Code as the coding agent and VS Code as the editor. The
              Vercel CLI for deployments, logs and inspecting workflow runs.
              GitHub pull requests for history.
            </Block>
            <Block heading="How changes were checked">
              Every change was deployed to a Vercel preview and tested there
              before it was merged. Each pipeline run was inspected step by
              step with the workflow tooling.
            </Block>
            <Block heading="Limits placed on the model">
              The model must answer in a fixed structure, so a malformed
              answer is rejected. Quotes are copied from the transcript by
              timestamp, so the model cannot invent what was said.
            </Block>
            <Block heading="Test set and score">
              <Draft /> One episode&apos;s sponsor reads are labeled by hand,
              and the pipeline is scored against those labels. Results to be
              added.
            </Block>
          </div>
        </Section>
      </main>

      <nav
        aria-label="Proposal sections"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex justify-center px-4 print:hidden"
      >
        <ul className="pointer-events-auto flex max-w-full gap-1 overflow-x-auto rounded-full border border-zinc-200 bg-white/80 p-1 shadow-lg backdrop-blur motion-safe:animate-rise dark:border-zinc-800 dark:bg-zinc-900/80">
          {sections.map((section, index) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="block whitespace-nowrap rounded-full px-3 py-1.5 text-sm text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
              >
                <span className="mr-1.5 font-mono text-xs text-zinc-400">{index + 1}</span>
                {section.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}

function Section({
  id,
  number,
  title,
  children,
}: {
  id: string;
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="flex min-h-screen flex-col justify-center border-t border-zinc-200 py-24 dark:border-zinc-800"
    >
      <Eyebrow>
        {String(number).padStart(2, "0")} / {String(sections.length).padStart(2, "0")}
      </Eyebrow>
      <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h2>
      {children}
    </section>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="font-mono text-xs tracking-widest text-zinc-500 uppercase">{children}</p>
  );
}

function Lead({ children }: { children: ReactNode }) {
  return (
    <p className="mt-4 max-w-2xl text-lg text-zinc-600 dark:text-zinc-400">{children}</p>
  );
}

function Block({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="font-medium">{heading}</h3>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">{children}</p>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <dd className="text-2xl font-semibold tracking-tight sm:text-3xl">{value}</dd>
      <dt className="mt-1 text-sm text-zinc-500">{label}</dt>
    </div>
  );
}

function Pair({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_1fr] gap-2">
      <dt className="text-zinc-500">{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Lane({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
      <h3 className="font-medium">{title}</h3>
      <p className="text-sm text-zinc-500">{note}</p>
      <div className="mt-4 space-y-2">{children}</div>
    </div>
  );
}

// One box in the architecture diagram. "accent" marks what Vercel adds,
// "stays" marks what remains in AWS, and "muted" marks the manual step that
// goes away.
function Node({
  name,
  detail,
  accent,
  stays,
  muted,
}: {
  name: string;
  detail: string;
  accent?: boolean;
  stays?: boolean;
  muted?: boolean;
}) {
  const tone = accent
    ? "border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900"
    : muted
      ? "border-dashed border-zinc-300 text-zinc-500 dark:border-zinc-700"
      : "border-zinc-200 dark:border-zinc-800";
  return (
    <div className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${tone}`}>
      <div>
        <p className="text-sm font-medium">{name}</p>
        <p className={`text-sm ${accent ? "opacity-70" : "text-zinc-500"}`}>{detail}</p>
      </div>
      {(accent || stays) && (
        <span className="shrink-0 font-mono text-[10px] tracking-widest uppercase opacity-70">
          {accent ? "Vercel" : "Stays"}
        </span>
      )}
    </div>
  );
}

function DemoLink({ href, title, text }: { href: string; title: string; text: string }) {
  return (
    // Opens in a new tab so the proposal stays open behind the demo.
    <Link
      href={href}
      target="_blank"
      className="group rounded-2xl border border-zinc-200 p-5 transition-colors hover:border-zinc-900 dark:border-zinc-800 dark:hover:border-white"
    >
      <h3 className="font-medium">
        {title}{" "}
        <span className="inline-block transition-transform group-hover:translate-x-1">↗</span>
      </h3>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{text}</p>
    </Link>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="border-t border-zinc-200 pt-4 dark:border-zinc-800">
      <span className="font-mono text-xs text-zinc-400">Step {n}</span>
      <h3 className="mt-1 font-medium">{title}</h3>
      <p className="mt-1 text-zinc-600 dark:text-zinc-400">{children}</p>
    </li>
  );
}

// Marks text that is a placeholder or depends on unfinished work. Every use
// must be removed before the page is submitted.
function Draft() {
  return (
    <span className="mr-1 rounded bg-amber-100 px-1.5 py-0.5 align-middle font-mono text-[10px] tracking-widest text-amber-800 uppercase dark:bg-amber-900/40 dark:text-amber-300">
      Draft
    </span>
  );
}
