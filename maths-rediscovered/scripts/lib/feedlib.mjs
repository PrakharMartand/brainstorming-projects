// Pure helpers for the daily feed: parsing, scoring, merging. No network here,
// so everything is unit-testable against fixtures.

import { createHash } from 'node:crypto';

export const DOMAINS = [
  'llm-training',
  'llm-inference',
  'optimization',
  'probability',
  'information-theory',
  'linear-algebra',
  'reinforcement-learning',
  'games',
  'finance',
  'complexity',
];

/** Keyword → domain map. Patterns are matched case-insensitively on title + summary. */
const DOMAIN_RULES = [
  ['llm-training', /\b(language model|llms?\b|transformer|pre-?train|fine-?tun|rlhf|scaling law|tokeni[sz]|distillation|in-context)/i],
  ['llm-inference', /\b(decoding|token sampling|llm inference|attention (mechanism|head|layer)|self-attention|kv[- ]cache|speculative|quanti[sz]ation|retrieval[- ]augmented|context (length|window)|positional (encoding|embedding))/i],
  ['optimization', /\b(optimi[sz]ation|gradient|convex|stochastic approximation|sgd\b|adam\b|convergence rate|saddle|non-?convex|loss landscape)/i],
  ['probability', /\b(probabilit|random|stochastic|martingale|concentration|markov chain|brownian|central limit|bayes|statistic|estimator|hypothesis test)/i],
  ['information-theory', /\b(entropy|information[- ]theor|mutual information|compression|coding theorem|channel capacity|kullback|divergence)/i],
  ['linear-algebra', /\b(matri(x|ces)|eigen|singular value|low[- ]rank|spectral|tensor decomposition|random projection|linear algebra)/i],
  ['reinforcement-learning', /\b(reinforcement learning|bandit|regret|markov decision|policy gradient|q-learning|bellman|reward model)/i],
  ['games', /\b(game theory|nash|equilibri|minimax|chess|computer go|poker|self-play|zero-sum|auction|mechanism design|fair division|envy)/i],
  ['finance', /\b(financ|option pricing|portfolio|volatility|market|trading|hedg|asset pric|risk measure|kelly)/i],
  ['complexity', /\b(complexity|np-hard|np-complete|polynomial[- ]time|p vs\.? np|vp\b|vnp\b|circuit lower bound|computab|proof assistant|lean 4|mathlib|formal(ly)? verifi)/i],
];

/** Signals that a piece is about mathematics with a result, not just an application. */
const MATH_SIGNAL = /\b(theorems?\b|proofs?\b|prove[sd]?\b|proving|conjectur|lemma|inequalit|bounds?\b|millennium|riemann|hypothes[ie]s\b|counterexample|optimal|provabl)/gi;

export function stableId(url) {
  return 'fd-' + createHash('sha1').update(url.trim().replace(/\/+$/, '')).digest('hex').slice(0, 10);
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", hellip: '…', mdash: '—', ndash: '–', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };

export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Strip CDATA, tags and collapse whitespace into plain text. */
export function plainText(s = '') {
  let out = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  out = decodeEntities(out); // entities first: some feeds double-encode HTML
  out = out
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decodeEntities(out).replace(/\s+/g, ' ').trim();
}

function tag(block, name) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, 'i'));
  return m ? m[1] : '';
}

function tags(block, name) {
  return [...block.matchAll(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, 'gi'))].map((m) => m[1]);
}

export function truncate(s, n = 600) {
  if (s.length <= n) return s;
  const cut = s.slice(0, n);
  const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '));
  return (lastStop > n * 0.5 ? cut.slice(0, lastStop + 1) : cut.replace(/\s+\S*$/, '') + '…').trim();
}

/** RSS 2.0 parser (Quanta, WordPress blogs). */
export function parseRss(xml, source) {
  return [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([block]) => {
    const link = plainText(tag(block, 'link')) || plainText(tag(block, 'guid'));
    const categories = tags(block, 'category').map(plainText);
    const description = plainText(tag(block, 'description'));
    const creators = tags(block, 'dc:creator').map(plainText).filter(Boolean);
    return {
      title: plainText(tag(block, 'title')),
      url: link,
      summary: description,
      authors: creators,
      published: new Date(plainText(tag(block, 'pubDate')) || Date.now()).toISOString(),
      categories,
      source: source.name,
      sourceKind: source.kind,
    };
  });
}

/** arXiv Atom API parser. */
export function parseArxiv(xml) {
  return [...xml.matchAll(/<entry>[\s\S]*?<\/entry>/gi)].map(([block]) => {
    const absLink = block.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/i)?.[1] ?? plainText(tag(block, 'id'));
    const cats = [...block.matchAll(/<category[^>]*term="([^"]+)"/gi)].map((m) => m[1]);
    return {
      title: plainText(tag(block, 'title')),
      url: absLink.replace(/^http:/, 'https:').replace(/v\d+$/, ''),
      summary: plainText(tag(block, 'summary')),
      authors: tags(block, 'name').map(plainText),
      published: new Date(plainText(tag(block, 'published'))).toISOString(),
      categories: cats,
      source: 'arXiv',
      sourceKind: 'preprint',
    };
  });
}

/** Hugging Face daily papers API (JSON). */
export function parseHfDaily(json) {
  const arr = Array.isArray(json) ? json : [];
  return arr
    .map((row) => row.paper ?? row)
    .filter((p) => p && p.id && p.title)
    .map((p) => ({
      title: plainText(p.title),
      url: `https://arxiv.org/abs/${p.id}`,
      summary: plainText(p.summary ?? ''),
      authors: (p.authors ?? []).map((a) => a.name).filter(Boolean),
      published: new Date(p.publishedAt ?? Date.now()).toISOString(),
      categories: [],
      source: 'Hugging Face Daily Papers',
      sourceKind: 'paper-digest',
    }));
}

const CANONICAL = [
  [/^theorem/, 'theorem'], [/^proo|^prov(e|ing)/, 'proof'], [/^conjectur/, 'conjecture'], [/^lemma/, 'lemma'],
  [/^inequalit/, 'inequality'], [/^bound/, 'bounds'], [/^millennium/, 'millennium-problem'], [/^riemann/, 'riemann'],
  [/^hypothes/, 'hypothesis'], [/^counterexample/, 'counterexample'], [/^optimal/, 'optimality'], [/^provabl/, 'provable'],
];
const canonicalTag = (h) => CANONICAL.find(([re]) => re.test(h))?.[1] ?? h;

export function classify(item) {
  const text = `${item.title} ${item.summary} ${(item.categories ?? []).join(' ')}`;
  const domains = DOMAIN_RULES.filter(([, re]) => re.test(text)).map(([d]) => d);
  const mathHits = (text.match(MATH_SIGNAL) ?? []).map((s) => s.toLowerCase());
  const tags = [...new Set(mathHits.map(canonicalTag))].slice(0, 4);
  return { domains, tags, mathSignal: mathHits.length };
}

const KIND_WEIGHT = { journalism: 3, journal: 3, 'research-blog': 2.5, news: 2, encyclopedia: 1, 'paper-digest': 1.5, preprint: 1 };

/** Relevance score: field coverage + strength of the mathematical signal + source reliability + recency. */
export function score(item, now = new Date()) {
  const { domains, mathSignal } = classify(item);
  const ageDays = Math.max(0, (now - new Date(item.published)) / 86400000);
  const recency = Math.max(0, 3 - ageDays) / 3;
  return Number((domains.length * 1.2 + Math.min(mathSignal, 5) * 0.8 + (KIND_WEIGHT[item.sourceKind] ?? 1) + recency * 2).toFixed(3));
}

/** Normalises a raw item into the published FeedItem shape. */
export function finalise(item, now = new Date()) {
  const { domains, tags } = classify(item);
  return {
    id: stableId(item.url),
    title: item.title,
    summary: truncate(item.summary),
    url: item.url,
    source: item.source,
    sourceKind: item.sourceKind,
    authors: item.authors.slice(0, 12),
    published: item.published,
    tags,
    domains,
    score: score(item, now),
  };
}

/**
 * Picks today's items: relevant ones only, unseen in previous days, capped per
 * source so the feed stays varied.
 */
const CURATED = new Set(['journalism', 'journal', 'research-blog']);

export function selectDaily(rawItems, { seenIds = new Set(), now = new Date(), caps = {}, maxItems = 14, minScore = 4 } = {}) {
  const perSource = {};
  const seen = new Set(seenIds);
  return rawItems
    .filter((i) => i.title && /^https:\/\//.test(i.url))
    .filter((i) => {
      // Edited sources (journalism, journals, research blogs) are already maths-focused: keep them.
      if (CURATED.has(i.sourceKind)) return true;
      // Preprints and paper digests must state a mathematical result and touch an archive field.
      const { domains, mathSignal } = classify(i);
      return mathSignal > 0 && domains.length > 0 && score(i, now) >= minScore;
    })
    .map((i) => finalise(i, now))
    .sort((a, b) => b.score - a.score)
    .filter((i) => {
      if (seen.has(i.id)) return false;
      seen.add(i.id);
      const cap = caps[i.source] ?? 4;
      perSource[i.source] = (perSource[i.source] ?? 0) + 1;
      return perSource[i.source] <= cap;
    })
    .slice(0, maxItems);
}

/** Inserts/replaces today's day and keeps the most recent `keepDays` days. */
export function mergeFeed(previous, today, items, sources, keepDays = 7, now = new Date()) {
  const days = (previous?.days ?? []).filter((d) => d.date !== today);
  if (items.length) days.push({ date: today, items });
  days.sort((a, b) => b.date.localeCompare(a.date));
  return { generatedAt: now.toISOString(), sources, days: days.slice(0, keepDays) };
}
