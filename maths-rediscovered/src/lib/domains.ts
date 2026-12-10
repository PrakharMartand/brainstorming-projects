import type { Domain, Status } from '../types';

export const DOMAINS: Record<Domain, { label: string; short: string; blurb: string }> = {
  'llm-training': { label: 'LLM training', short: 'Training', blurb: 'Losses, optimisers and the maths of fitting billions of parameters.' },
  'llm-inference': { label: 'LLM inference', short: 'Inference', blurb: 'Decoding, sampling, positional encoding and serving.' },
  optimization: { label: 'Optimisation', short: 'Optim.', blurb: 'Gradients, convergence rates and step sizes.' },
  probability: { label: 'Probability & statistics', short: 'Prob.', blurb: 'Uncertainty, estimation and evaluation.' },
  'information-theory': { label: 'Information theory', short: 'Info.', blurb: 'Entropy, compression and divergence.' },
  'linear-algebra': { label: 'Linear algebra', short: 'Lin. alg.', blurb: 'Low rank, projections and spectra.' },
  'reinforcement-learning': { label: 'Reinforcement learning', short: 'RL', blurb: 'Values, policies and exploration.' },
  games: { label: 'Games & chess', short: 'Games', blurb: 'Search, equilibria and self-play.' },
  finance: { label: 'Markets & trading', short: 'Markets', blurb: 'Pricing, hedging and position sizing.' },
  complexity: { label: 'Computation & complexity', short: 'Complexity', blurb: 'What can be computed, and how fast.' },
};

export const DOMAIN_ORDER = Object.keys(DOMAINS) as Domain[];

export const STATUS: Record<Status, { label: string; tone: 'proven' | 'open' | 'partial' }> = {
  proven: { label: 'Proven', tone: 'proven' },
  open: { label: 'Open problem', tone: 'open' },
  'partially-resolved': { label: 'Partially resolved', tone: 'partial' },
};

export const SOURCE_KIND_LABEL: Record<string, string> = {
  journalism: 'Science journalism',
  journal: 'Peer-reviewed journal',
  preprint: 'Preprint · not yet peer-reviewed',
  'research-blog': 'Research blog',
  encyclopedia: 'Encyclopedia',
  news: 'News report',
  'paper-digest': 'Curated paper digest',
};
