import type { VizKey } from '../types';

/**
 * What each 3D object shows. Plaster is the setting; the red part is always
 * what the theorem asserts. The dial changes one quantity in the maths and the
 * object is recomputed from it (see src/three/models.ts).
 */
export interface ObjectInfo {
  caption: string;
  dial: { label: string; min: number; max: number; step: number; rest: number; read: (v: number) => string };
  /** Resting view, in degrees. */
  yaw: number;
  pitch: number;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

export const OBJECTS: Record<VizKey, ObjectInfo> = {
  bayes: {
    caption: 'Floor area is probability. The raised blocks are the worlds where the evidence appears; red is where the hypothesis is also true. The posterior is red as a share of everything raised.',
    dial: { label: 'Prior', min: 0.03, max: 0.7, step: 0.01, rest: 0.22, read: (p) => `${pct(p)} before, ${pct((p * 0.92) / (p * 0.92 + (1 - p) * 0.24))} after` },
    yaw: -32, pitch: 30,
  },
  clt: {
    caption: 'Each slice, back to front, adds more lopsided random terms. The red curve is the exact normal bell; by the front edge the plaster has grown into it.',
    dial: { label: 'Terms added', min: 3, max: 60, step: 1, rest: 30, read: (n) => `${n}` },
    yaw: -30, pitch: 24,
  },
  hoeffding: {
    caption: 'The horn is Hoeffding’s bound, tightening as samples arrive from left to right. The red thread is a running average: it may wander, but it has to leave through the narrow end.',
    dial: { label: 'Chance of failure allowed', min: 0.01, max: 0.5, step: 0.01, rest: 0.05, read: pct },
    yaw: -24, pitch: 16,
  },
  markov: {
    caption: 'Column height is the long-run share of time a random walker spends on each page. Start the walk anywhere and these heights do not change. The red page ranks first.',
    dial: { label: 'Chance of following a link', min: 0.1, max: 0.98, step: 0.01, rest: 0.85, read: pct },
    yaw: 24, pitch: 30,
  },
  'source-coding': {
    caption: 'Huffman’s code tree, hung as a mobile that really balances: each weight is a symbol’s probability. The heaviest symbol hangs nearest the top, so it gets the shortest code.',
    dial: { label: 'Unevenness of the source', min: 0, max: 1.1, step: 0.05, rest: 0.55, read: (s) => { const p = [0, 1, 2, 3, 4, 5].map((i) => Math.exp(-s * i)); const z = p.reduce((a, b) => a + b); return `${(-p.reduce((a, x) => a + (x / z) * Math.log2(x / z), 0)).toFixed(2)} bits of entropy`; } },
    yaw: -20, pitch: 8,
  },
  kl: {
    caption: 'Behind, two distributions. In front, what it costs to mistake one for the other, point by point. It dips below the line in places, but the red above always outweighs the red below.',
    dial: { label: 'Distance between them', min: 0, max: 2.2, step: 0.05, rest: 1.3, read: (d) => `divergence ${((d * d) / 2).toFixed(2)}` },
    yaw: -26, pitch: 18,
  },
  softmax: {
    caption: 'The triangle is every way to split probability among three tokens. Height is score plus temperature times entropy. The red ball sits at the single highest point, and that point is the softmax.',
    dial: { label: 'Temperature', min: 0.1, max: 3, step: 0.05, rest: 0.7, read: (t) => t.toFixed(2) },
    yaw: 12, pitch: 36,
  },
  'universal-approximation': {
    caption: 'The red curves belong to a smooth surface. The blocks are neurons, each one a flat step. Add enough of them and the steps come as close to the surface as you ask.',
    dial: { label: 'Steps per side', min: 3, max: 18, step: 1, rest: 9, read: (n) => `${n}` },
    yaw: -34, pitch: 30,
  },
  backprop: {
    caption: 'A small network with real weights. The thickness of each red rod is how much the loss would change if that connection moved: all of them computed in one backward pass.',
    dial: { label: 'Input', min: -2, max: 2, step: 0.1, rest: 0.8, read: (x) => x.toFixed(1) },
    yaw: -28, pitch: 16,
  },
  'gradient-descent': {
    caption: 'A valley with one steep and one shallow direction. The red path walks downhill. Past a step size of 2 it overshoots the steep walls and climbs out.',
    dial: { label: 'Step size (× 1/L)', min: 0.1, max: 2.04, step: 0.02, rest: 1.7, read: (e) => (e > 2 ? `${e.toFixed(2)}, diverging` : e.toFixed(2)) },
    yaw: -36, pitch: 38,
  },
  'eckart-young': {
    caption: 'A matrix turns a ball into this egg. The best simpler matrix keeps the longest axes and flattens the rest: red is what survives.',
    dial: { label: 'Axes kept', min: 1, max: 3, step: 1, rest: 2, read: (k) => `${k} of 3` },
    yaw: -30, pitch: 18,
  },
  'johnson-lindenstrauss': {
    caption: 'A cloud of points and its shadow. The red pair is the same distance apart in both, nearly. Here three dimensions become two; the lemma does it from millions to a few thousand.',
    dial: { label: 'Turn the cloud', min: 0, max: 180, step: 5, rest: 40, read: (a) => `${a}°` },
    yaw: -24, pitch: 22,
  },
  rope: {
    caption: 'Position in the text is height; position is encoded by turning. Every red rung joins two words the same distance apart, and they are all the same rung: slide it along the text and only its height changes.',
    dial: { label: 'Words apart', min: 1, max: 9, step: 1, rest: 4, read: (n) => `${n}` },
    yaw: 20, pitch: 12,
  },
  bellman: {
    caption: 'Height is how good it is to stand on each square. Value spreads out from the red goal one look-ahead at a time, until the red route is simply uphill.',
    dial: { label: 'Look-aheads', min: 0, max: 20, step: 1, rest: 14, read: (k) => `${k}` },
    yaw: -38, pitch: 34,
  },
  ucb: {
    caption: 'Solid column: what each option has paid so far. Thin mast: how much better it could still be. The next try goes to the tallest mast, in red, however short its column.',
    dial: { label: 'Tries so far', min: 8, max: 600, step: 4, rest: 60, read: (t) => `${t}` },
    yaw: -22, pitch: 16,
  },
  minimax: {
    caption: 'A penalty kick: every mix of left and right for kicker and keeper. At the red point both red rods lie dead level, so neither player gains by changing alone.',
    dial: { label: 'Keeper’s bad side: goals scored', min: 0.2, max: 0.85, step: 0.01, rest: 0.4, read: pct },
    yaw: -38, pitch: 26,
  },
  zermelo: {
    caption: 'Chess has exactly one of three fates under perfect play, and it was settled the day the rules were written. Nobody knows which. Red marks the square where it ends.',
    dial: { label: 'Fate', min: -1, max: 1, step: 1, rest: 1, read: (v) => (v > 0 ? 'White wins' : v < 0 ? 'Black wins' : 'Draw') },
    yaw: -30, pitch: 20,
  },
  kelly: {
    caption: 'Left to right, the share you stake; back to front, a shrinking edge. Height is long-run growth. The red ridge is the best stake; everything beyond it risks more to earn less.',
    dial: { label: 'Payout odds', min: 0.6, max: 3, step: 0.1, rest: 1, read: (b) => `${b.toFixed(1)} to 1` },
    yaw: -30, pitch: 28,
  },
  'black-scholes': {
    caption: 'The price of an option. At the back edge it expires and the price is a sharp bend; towards the front there is more time left and the bend melts into the red curve, today’s price.',
    dial: { label: 'Volatility', min: 0.08, max: 0.8, step: 0.02, rest: 0.34, read: pct },
    yaw: 38, pitch: 30,
  },
  'p-vs-np': {
    caption: 'Checking the red route takes one walk. Finding it can take trying everything. Whether finding is always as easy as checking is the open question.',
    dial: { label: 'Maze size', min: 4, max: 14, step: 1, rest: 9, read: (n) => `${n} × ${n}` },
    yaw: -30, pitch: 52,
  },
};
