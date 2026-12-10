/**
 * Core content model for the archive.
 *
 * Prose fields support a deliberately tiny markup: `$inline$` and `$$display$$`
 * TeX (rendered with KaTeX), `**bold**`, `*italic*` and `` `code` ``.
 * Blank lines separate paragraphs.
 */

export type Domain =
  | 'llm-training'
  | 'llm-inference'
  | 'optimization'
  | 'probability'
  | 'information-theory'
  | 'linear-algebra'
  | 'reinforcement-learning'
  | 'games'
  | 'finance'
  | 'complexity';

export type Status = 'proven' | 'open' | 'partially-resolved';

export type VizKey =
  | 'bayes'
  | 'universal-approximation'
  | 'backprop'
  | 'gradient-descent'
  | 'softmax'
  | 'source-coding'
  | 'kl'
  | 'eckart-young'
  | 'johnson-lindenstrauss'
  | 'clt'
  | 'hoeffding'
  | 'markov'
  | 'minimax'
  | 'zermelo'
  | 'bellman'
  | 'ucb'
  | 'kelly'
  | 'black-scholes'
  | 'rope'
  | 'p-vs-np';

export interface Video {
  /** YouTube video id. */
  id: string;
  title: string;
  channel?: string;
  note?: string;
}

export interface Reference {
  label: string;
  url: string;
  kind: 'paper' | 'book' | 'notes' | 'article' | 'encyclopedia';
}

export interface Theorem {
  slug: string;
  /** Library catalogue number, e.g. "MR-007". */
  catalog: string;
  title: string;
  aka?: string[];
  status: Status;
  year: number;
  /** Displayed instead of `year` when the date is a range or approximate. */
  yearLabel?: string;
  authors: string[];
  domains: Domain[];
  oneLiner: string;
  /** Display TeX for the formal statement. */
  statement: string;
  statementNote?: string;
  intuition: string;
  history: {
    summary: string;
    timeline: { year: string; event: string }[];
  };
  uses: { area: string; detail: string }[];
  proof: {
    approach: string;
    steps: { title: string; body: string }[];
    remark?: string;
  };
  inAI: {
    summary: string;
    pipeline: { stage: string; detail: string }[];
    code?: { language: string; caption: string; source: string };
  };
  viz: VizKey;
  vizCaption: string;
  videos: Video[];
  references: Reference[];
  related: string[];
}

/** A finding produced by the daily fetch job. */
export interface FeedItem {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  sourceKind: 'journalism' | 'journal' | 'preprint' | 'research-blog' | 'encyclopedia' | 'news' | 'paper-digest';
  authors: string[];
  published: string;
  tags: string[];
  domains: Domain[];
  score: number;
}

export interface DailyFeed {
  generatedAt: string;
  sources: { name: string; url: string; ok: boolean; count: number }[];
  days: { date: string; items: FeedItem[] }[];
}

/** A community-proposed finding that a maintainer approved and merged. */
export interface CommunityEntry {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  sourceKind: FeedItem['sourceKind'];
  authors: string[];
  published: string;
  domains: Domain[];
  tags: string[];
  addedAt: string;
  issue: number;
  proposedBy?: string;
}
