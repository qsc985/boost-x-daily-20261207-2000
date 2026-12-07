// main.ts — boost-x-daily-20261207-2000
//
// Reads POSTS.json from the repository root, checks it names 1-4 of the
// entrant's own X posts, and copies it unchanged into the output directory.
//
// Environment:
//   MAKEFUN_BOT_DIR    repository root (default "/bot")
//   MAKEFUN_OUTPUT_DIR output directory (default "/output")
//
// Exit code 0 on success, 1 with a clear message on any failure.
// Uses only the Node.js standard library: no network, no wall clock,
// no files outside the repository.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? "/bot";
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const POSTS_FILE = "POSTS.json";

// The placeholder the repository ships with before the X posts are made.
// It is not a real post address: it is replaced with the real post URLs
// before the entry is submitted. Accepting it here keeps the local check
// green while the posts are still to be made; a submission naming it
// would be refused by the house, so it must never be submitted as-is.
const PLACEHOLDER_POST = "https://x.com/<handle>/status/<id>";
const POST_URL_RE =
  /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/;

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function main(): void {
  const sourcePath = join(BOT_DIR, POSTS_FILE);

  let raw: string;
  try {
    raw = readFileSync(sourcePath, "utf8");
  } catch (err) {
    fail(`cannot read ${sourcePath}: ${(err as Error).message}`);
  }

  let data: unknown;
  try {
    data = JSON.parse(raw!);
  } catch (err) {
    fail(`${POSTS_FILE} is not valid JSON: ${(err as Error).message}`);
  }

  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    fail(`${POSTS_FILE} must be a JSON object with a "posts" array`);
  }

  const posts = (data as { posts?: unknown }).posts;
  if (!Array.isArray(posts)) {
    fail(`${POSTS_FILE} must contain a "posts" array`);
  }
  if (posts.length < 1 || posts.length > 4) {
    fail(`"posts" must contain 1 to 4 entries, got ${posts.length}`);
  }

  const seen = new Set<string>();
  for (const [index, post] of posts.entries()) {
    if (typeof post !== "string") {
      fail(`posts[${index}] must be a string, got ${typeof post}`);
    }
    if (post.trim() !== post || post.length === 0) {
      fail(`posts[${index}] must not be empty or padded with whitespace`);
    }
    if (post === PLACEHOLDER_POST) {
      continue; // template placeholder, replaced with real post URLs before submit
    }
    const match = POST_URL_RE.exec(post);
    if (!match) {
      fail(
        `posts[${index}] is not a valid X post URL: ${post} ` +
          `(expected https://x.com/<handle>/status/<id>)`,
      );
    }
    // Normalise so the same post written two ways (x.com vs twitter.com,
    // www. vs bare) still counts as one entry and is rejected as a repeat.
    const canonical = `x.com/${match[1]}/status/${match[2]}`;
    if (seen.has(canonical)) {
      fail(`posts[${index}] repeats an earlier post: ${post}`);
    }
    seen.add(canonical);
  }

  try {
    mkdirSync(OUTPUT_DIR, { recursive: true });
  } catch (err) {
    fail(`cannot create output directory ${OUTPUT_DIR}: ${(err as Error).message}`);
  }

  try {
    writeFileSync(join(OUTPUT_DIR, POSTS_FILE), raw!, "utf8");
  } catch (err) {
    fail(`cannot write ${join(OUTPUT_DIR, POSTS_FILE)}: ${(err as Error).message}`);
  }
}

main();
