// GET /api/runs lists the processing runs the home page should show.
//
// The home page itself is cached. Its "Processing" section calls this route
// from the browser every few seconds, so progress is live without making
// the whole page dynamic.

import { connection } from "next/server";
import { getVisibleRuns } from "@/lib/runs";

export async function GET() {
  // Run on every request; never prerender or cache this response.
  await connection();
  return Response.json(await getVisibleRuns(), {
    headers: { "Cache-Control": "no-store" },
  });
}
