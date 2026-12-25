import type { CommunityEntry, Domain, FeedItem, Theorem, VizKey } from '../types';

/**
 * The archive is arranged as seven rooms. Each has one flat wall colour, used
 * behind its 3D objects, on its theorem pages and on related daily findings,
 * so colour always tells you where in the collection you are.
 */
export type RoomId = 'chance' | 'information' | 'learning' | 'space' | 'strategy' | 'markets' | 'limits';

export interface Room {
  id: RoomId;
  name: string;
  blurb: string;
  /** Wall colour, and the ink that reads on it. */
  wall: string;
  ink: '#ffffff' | '#17151c';
  /** The same hue as text on a light and a dark page. */
  onLight: string;
  onDark: string;
}

export const ROOMS: Room[] = [
  { id: 'chance', name: 'Chance', wall: '#2f55c4', ink: '#ffffff', onLight: '#2f55c4', onDark: '#9db2ff', blurb: 'How evidence adds up, and how sure you are allowed to be about it.' },
  { id: 'information', name: 'Information', wall: '#f2a5b5', ink: '#17151c', onLight: '#ad3f5c', onDark: '#f2a5b5', blurb: 'Surprise measured in bits: the arithmetic behind every language-model loss.' },
  { id: 'learning', name: 'Learning', wall: '#6f2a4b', ink: '#ffffff', onLight: '#6f2a4b', onDark: '#e39ac0', blurb: 'Why networks can represent almost anything, and how they get there step by step.' },
  { id: 'space', name: 'Space', wall: '#0c7780', ink: '#ffffff', onLight: '#0c6d75', onDark: '#6cc9d1', blurb: 'High-dimensional geometry: squash it, rotate it, keep what matters.' },
  { id: 'strategy', name: 'Strategy', wall: '#1e6a40', ink: '#ffffff', onLight: '#1e6a40', onDark: '#7ccb9b', blurb: 'Playing well against a rival, an unknown world, or a very large game tree.' },
  { id: 'markets', name: 'Markets', wall: '#edae12', ink: '#17151c', onLight: '#8a6000', onDark: '#edae12', blurb: 'What to pay for risk, and how much of your money to put on it.' },
  { id: 'limits', name: 'Limits', wall: '#23212b', ink: '#ffffff', onLight: '#23212b', onDark: '#cfcad8', blurb: 'The door at the end of the corridor. Nobody has opened it yet.' },
];

export const ROOM_BY_ID = Object.fromEntries(ROOMS.map((r) => [r.id, r])) as Record<RoomId, Room>;

/** Every object hangs in exactly one room. The Record type makes a missing one a build error. */
const ROOM_OF: Record<VizKey, RoomId> = {
  bayes: 'chance',
  clt: 'chance',
  hoeffding: 'chance',
  markov: 'chance',
  'source-coding': 'information',
  kl: 'information',
  softmax: 'information',
  'universal-approximation': 'learning',
  backprop: 'learning',
  'gradient-descent': 'learning',
  'eckart-young': 'space',
  'johnson-lindenstrauss': 'space',
  rope: 'space',
  bellman: 'strategy',
  ucb: 'strategy',
  minimax: 'strategy',
  zermelo: 'strategy',
  kelly: 'markets',
  'black-scholes': 'markets',
  'p-vs-np': 'limits',
};

export const roomOf = (t: Pick<Theorem, 'viz'>): Room => ROOM_BY_ID[ROOM_OF[t.viz]];

/** Findings arrive tagged with several fields; the most specific one decides the room. */
const TITLE_RULES: [RoomId, RegExp][] = [
  ['markets', /\b(financ|portfolio|option pric|volatilit|asset|market|hedg|kelly)/i],
  ['strategy', /\b(bandit|regret|reinforcement|\brl\b|q-learning|mdp|policy|game|nash|equilibri|minimax|chess|auction|unfair|fair)/i],
  ['information', /\b(entrop|information|coding|codes?\b|channel|capacity|compress|divergence|bits?\b)/i],
  ['limits', /\b(complexity|np\b|lower bound|circuit|hard(ness)?\b|undecid|riemann|millennium|quantum|proof|prov(e|ing)|formaliz|conjecture)/i],
  ['space', /\b(matri|tensor|low-rank|geometr|manifold|spectral|spherical|transport|curvature|ricci|latent)/i],
  ['learning', /\b(gradient|optimi[sz]|convex|neural|network|training|learning|language model|transformer|llm)/i],
  ['chance', /\b(probabilit|random|stochastic|bayes|sampling|statistic|gaussian|regression)/i],
];
const DOMAIN_ROOM: Record<Domain, RoomId> = {
  finance: 'markets',
  games: 'strategy',
  'reinforcement-learning': 'strategy',
  'information-theory': 'information',
  'linear-algebra': 'space',
  complexity: 'limits',
  optimization: 'learning',
  'llm-training': 'learning',
  'llm-inference': 'learning',
  probability: 'chance',
};

export function roomOfFinding(item: Pick<FeedItem | CommunityEntry, 'title' | 'domains'>): Room {
  const byTitle = TITLE_RULES.find(([, re]) => re.test(item.title))?.[0];
  return ROOM_BY_ID[byTitle ?? DOMAIN_ROOM[item.domains[0]] ?? 'limits'];
}
