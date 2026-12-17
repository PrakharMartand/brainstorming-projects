import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { classify, mergeFeed, parseArxiv, parseHfDaily, parseRss, plainText, selectDaily, stableId, truncate } from '../lib/feedlib.mjs';

const fx = (f) => readFile(new URL(`./fixtures/${f}`, import.meta.url), 'utf8');
const NOW = new Date('2026-12-10T06:20:00Z');

test('plainText strips CDATA, tags and decodes entities', () => {
  assert.equal(plainText('<![CDATA[<p>It&#8217;s <em>fine</em> &amp; good</p>]]>'), 'It’s fine & good');
});

test('stableId is deterministic and ignores trailing slashes', () => {
  assert.equal(stableId('https://x.org/a/'), stableId('https://x.org/a'));
  assert.match(stableId('https://x.org/a'), /^fd-[0-9a-f]{10}$/);
});

test('truncate prefers sentence boundaries', () => {
  const s = 'First sentence is here. ' + 'x'.repeat(50);
  assert.equal(truncate(s, 40), 'First sentence is here.');
});

test('parseArxiv extracts https abs URLs without version, authors and categories', async () => {
  const items = parseArxiv(await fx('arxiv.xml'));
  assert.equal(items.length, 2);
  assert.equal(items[0].url, 'https://arxiv.org/abs/2612.01234');
  assert.deepEqual(items[0].authors, ['Ada Example', 'Ben Sample']);
  assert.ok(items[0].categories.includes('cs.LG'));
  assert.equal(items[0].title, 'Optimal Regret Bounds for Bandit Exploration in Language Model Routing');
});

test('parseRss reads categories, creators and descriptions', async () => {
  const items = parseRss(await fx('rss.xml'), { name: 'Quanta Magazine', kind: 'journalism' });
  assert.equal(items[0].authors[0], 'Erica Klarreich');
  assert.equal(items[0].title, 'With a Counterexample, Mathematicians Show That It’s an Unfair World');
  assert.deepEqual(items[0].categories, ['Mathematics']);
});

test('parseHfDaily maps papers to arXiv URLs', async () => {
  const items = parseHfDaily(JSON.parse(await fx('hf.json')));
  assert.equal(items[0].url, 'https://arxiv.org/abs/2612.04444');
});

test('classify assigns fields and maths tags', () => {
  const c = classify({ title: 'Regret bounds for bandits', summary: 'We prove a theorem on reinforcement learning.', categories: [] });
  assert.ok(c.domains.includes('reinforcement-learning'));
  assert.ok(c.tags.includes('theorem'));
  assert.ok(c.tags.includes('bounds'));
});

test('selectDaily keeps relevant items, drops off-topic and already-seen ones', async () => {
  const raw = [
    ...parseArxiv(await fx('arxiv.xml')),
    // Same category filter the Quanta source applies in fetch-daily.mjs.
    ...parseRss(await fx('rss.xml'), { name: 'Quanta Magazine', kind: 'journalism' }).filter((i) => i.categories.some((c) => /mathematic/i.test(c))),
    ...parseHfDaily(JSON.parse(await fx('hf.json'))),
  ];
  const picked = selectDaily(raw, { now: NOW });
  const titles = picked.map((p) => p.title);
  assert.ok(titles.some((t) => t.startsWith('Optimal Regret Bounds')));
  assert.ok(titles.some((t) => t.startsWith('With a Counterexample')));
  assert.ok(titles.includes('Scaling Laws for Proof Search with Lean 4'));
  assert.ok(!titles.includes('A note on botanical illustration'));
  assert.ok(!titles.includes('How Bees See Colour'));
  assert.ok(!titles.includes('A Video Dataset'));

  const seen = new Set([picked[0].id]);
  assert.ok(!selectDaily(raw, { now: NOW, seenIds: seen }).some((p) => p.id === picked[0].id));
});

test('selectDaily caps items per source', async () => {
  const many = Array.from({ length: 10 }, (_, i) => ({
    title: `Convergence theorem ${i} for gradient descent`,
    summary: 'We prove optimal bounds for stochastic gradient optimization.',
    url: `https://arxiv.org/abs/2612.0000${i}`,
    authors: [],
    published: NOW.toISOString(),
    categories: [],
    source: 'arXiv',
    sourceKind: 'preprint',
  }));
  assert.equal(selectDaily(many, { now: NOW, caps: { arXiv: 3 } }).length, 3);
});

test('mergeFeed replaces today, sorts newest first and keeps 7 days', () => {
  const prev = { days: Array.from({ length: 8 }, (_, i) => ({ date: `2026-12-0${i + 1}`, items: [{ id: `x${i}` }] })) };
  const out = mergeFeed(prev, '2026-12-10', [{ id: 'new' }], [], 7, NOW);
  assert.equal(out.days.length, 7);
  assert.equal(out.days[0].date, '2026-12-10');
  assert.equal(out.generatedAt, NOW.toISOString());
});

test('selectDaily keeps curated sources without a field match and drops non-mathematical papers', () => {
  const base = { authors: [], published: NOW.toISOString(), categories: [] };
  const picked = selectDaily(
    [
      { ...base, title: 'A pleasant identity for the Bernoulli numbers', summary: 'Some remarks.', url: 'https://terrytao.wordpress.com/x', source: "Terence Tao's blog", sourceKind: 'research-blog' },
      { ...base, title: 'An Open Image Generation Foundation Model', summary: 'We train a large language model for images with reinforcement learning.', url: 'https://arxiv.org/abs/2612.1', source: 'Hugging Face Daily Papers', sourceKind: 'paper-digest' },
      { ...base, title: 'Regret bounds for language model routing', summary: 'We prove a theorem on bandit regret.', url: 'https://arxiv.org/abs/2612.2', source: 'Hugging Face Daily Papers', sourceKind: 'paper-digest' },
    ],
    { now: NOW },
  );
  const titles = picked.map((p) => p.title);
  assert.ok(titles.includes('A pleasant identity for the Bernoulli numbers'));
  assert.ok(titles.includes('Regret bounds for language model routing'));
  assert.ok(!titles.includes('An Open Image Generation Foundation Model'));
});
