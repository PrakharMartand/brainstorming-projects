#!/usr/bin/env node
// Daily findings job. Run by .github/workflows/maths-rediscovered-site.yml every
// morning; writes content/daily/feed.json. Safe to run locally: `npm run feed:fetch`.

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mergeFeed, parseArxiv, parseHfDaily, parseRss, selectDaily } from './lib/feedlib.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FEED_PATH = resolve(ROOT, 'content/daily/feed.json');
const UA = 'maths-rediscovered-feed/1.0 (+https://github.com/PrakharMartand/brainstorming-projects)';

const ARXIV_CATS = ['math.OC', 'math.PR', 'math.ST', 'stat.ML', 'cs.LG', 'cs.GT', 'cs.IT', 'cs.CC', 'q-fin.MF', 'q-fin.PM', 'q-fin.TR'];
const ARXIV_QUERY =
  `(${ARXIV_CATS.map((c) => `cat:${c}`).join(' OR ')}) AND (abs:theorem OR abs:prove OR abs:bound OR abs:convergence OR abs:optimal)`;

export const SOURCES = [
  {
    name: 'Quanta Magazine',
    kind: 'journalism',
    url: 'https://api.quantamagazine.org/feed/',
    parse: (body, src) =>
      parseRss(body, src).filter((i) => i.categories.some((c) => /mathematic|computer science|artificial intelligence/i.test(c))),
  },
  {
    name: "Terence Tao's blog",
    kind: 'research-blog',
    url: 'https://terrytao.wordpress.com/feed/',
    parse: (body, src) => parseRss(body, src),
  },
  {
    name: 'arXiv',
    kind: 'preprint',
    url: `https://export.arxiv.org/api/query?search_query=${encodeURIComponent(ARXIV_QUERY)}&sortBy=submittedDate&sortOrder=descending&max_results=150`,
    parse: (body) => parseArxiv(body),
  },
  {
    name: 'Hugging Face Daily Papers',
    kind: 'paper-digest',
    url: 'https://huggingface.co/api/daily_papers',
    parse: (body) => parseHfDaily(JSON.parse(body)),
  },
];

const CAPS = { arXiv: 5, 'Hugging Face Daily Papers': 3, 'Quanta Magazine': 4, "Terence Tao's blog": 2 };

async function fetchText(url, attempts = 3) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, accept: '*/*' }, signal: AbortSignal.timeout(25_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw lastErr;
}

export async function run({ now = new Date(), fetcher = fetchText, log = console.log } = {}) {
  const previous = JSON.parse(await readFile(FEED_PATH, 'utf8').catch(() => '{"days":[]}'));
  const today = now.toISOString().slice(0, 10);
  const seenIds = new Set(previous.days.filter((d) => d.date !== today).flatMap((d) => d.items.map((i) => i.id)));

  const status = [];
  const raw = [];
  for (const src of SOURCES) {
    try {
      const items = src.parse(await fetcher(src.url), src);
      // Only consider the last ~4 days from each source.
      const recent = items.filter((i) => now - new Date(i.published) < 4 * 86400000);
      raw.push(...recent);
      status.push({ name: src.name, url: src.url.split('?')[0], ok: true, count: recent.length });
      log(`✓ ${src.name}: ${items.length} items, ${recent.length} recent`);
    } catch (e) {
      status.push({ name: src.name, url: src.url.split('?')[0], ok: false, count: 0 });
      log(`✗ ${src.name}: ${e.message}`);
    }
  }

  const picked = selectDaily(raw, { seenIds, now, caps: CAPS });
  log(`Selected ${picked.length} findings for ${today}`);

  if (status.every((s) => !s.ok)) {
    log('All sources failed — keeping the previous feed unchanged.');
    return previous;
  }
  const feed = mergeFeed(previous, today, picked, status, 7, now);
  await writeFile(FEED_PATH, JSON.stringify(feed, null, 2) + '\n');
  return feed;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  run().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
