// fetch() for URLs typed in by visitors.
//
// The home page lets anyone submit a feed URL, and the server then requests
// that URL and the audio link inside it. Without a check, someone could point
// those requests at an address inside the hosting network. This refuses any
// address that is not on the public internet, and checks again on every
// redirect, because podcast audio links usually redirect several times.

import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { FatalError } from "workflow";

const privateRanges = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.168.0.0", 16],
] as const) {
  privateRanges.addSubnet(network, prefix, "ipv4");
}
privateRanges.addAddress("::", "ipv6");
privateRanges.addAddress("::1", "ipv6");
privateRanges.addSubnet("fc00::", 7, "ipv6");
privateRanges.addSubnet("fe80::", 10, "ipv6");

const MAX_REDIRECTS = 10;
// How long a server gets to start answering. Without a limit, one that
// never answers would hold the run open.
const RESPONSE_TIMEOUT_MS = 30_000;

async function assertPublic(url: URL): Promise<void> {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new FatalError(`Unsupported link type: ${url.protocol}`);
  }
  // IPv6 addresses are written in brackets inside a URL.
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = isIP(host)
    ? [{ address: host, family: isIP(host) }]
    : await lookup(host, { all: true });

  for (const { address, family } of addresses) {
    if (privateRanges.check(address, family === 6 ? "ipv6" : "ipv4")) {
      throw new FatalError(`${url.hostname} is not a public address`);
    }
  }
}

export async function fetchPublic(input: string): Promise<Response> {
  let url = new URL(input);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublic(url);
    // The timer covers the wait for the response to start, not the download
    // that follows, so a large audio file is not cut off part-way.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), RESPONSE_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetch(url, {
        redirect: "manual", // follow redirects here, so each one is checked
        headers: { "User-Agent": "podcast-insights/1.0" },
        signal: controller.signal,
      });
    } catch (error) {
      if (controller.signal.aborted) {
        // A plain Error, so the step is retried in case the server was busy.
        throw new Error(`${url.hostname} did not answer within 30 seconds`);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url);
      continue;
    }
    return response;
  }
  throw new FatalError("Too many redirects");
}
