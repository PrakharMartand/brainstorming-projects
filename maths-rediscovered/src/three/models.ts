import { Group, InstancedMesh, Matrix4, Mesh, SphereGeometry } from 'three';
import { mulberry32 } from '../lib/rng';
import type { VizKey } from '../types';
import { ball, block, cast, cylinder, dark, disposeGroup, lathe, mesh, path, plaster, plasterShell, rod, signal, slab, tube, v3 } from './kit';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type P3 = [number, number, number];
const group = (...c: (Group | Mesh | InstancedMesh)[]) => { const g = new Group(); g.add(...c); return g; };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

function lnGamma(x: number): number {
  const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  const t = x + 5.5 - (x + 0.5) * Math.log(x + 5.5);
  let s = 1.000000000190015;
  c.forEach((k, i) => (s += k / (x + 1 + i)));
  return -t + Math.log((2.5066282746310005 * s) / x);
}
const phi = (z: number) => Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI);
const Phi = (x: number) => {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const p = phi(x) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x > 0 ? 1 - p : p;
};

/* ---------------------------------------------------------------- Chance */

function bayes(prior: number) {
  const W = 1.9, gap = 0.035, tpr = 0.92, fpr = 0.24, hi = 0.95, lo = 0.14;
  const wH = prior * W, wN = W - wH;
  const col = (x: number, w: number, like: number, mat: typeof plaster) => {
    const front = like * W, back = W - front;
    return [
      block(w - gap, hi, front - gap, mat, [x, 0, W / 2 - front / 2]),
      block(w - gap, lo, back - gap, plaster, [x, 0, -W / 2 + back / 2]),
    ];
  };
  return group(...col(-W / 2 + wH / 2, wH, tpr, signal), ...col(W / 2 - wN / 2, wN, fpr, plaster));
}

function clt(N: number) {
  // Sum of n exponential(1) terms is Gamma(n); f is its standardised density.
  const f = (z: number, n: number) => {
    const x = n + z * Math.sqrt(n);
    return x <= 0 ? 0 : Math.exp((n - 1) * Math.log(x) - x - lnGamma(n)) * Math.sqrt(n);
  };
  const Z = (u: number) => lerp(-3, 3.4, u);
  const H = 2.4;
  const g = group(cast((u, v) => 0.1 + H * f(Z(u), lerp(1.6, N, v ** 1.6)), { w: 2.2, d: 1.7, n: 96, lines: 10 }));
  g.add(tube(range(61).map((i): P3 => [lerp(-1.1, 1.1, i / 60), 0.1 + H * phi(Z(i / 60)), 0.88]), 0.026, signal));
  return g;
}

function hoeffding(delta: number) {
  const g = new Group();
  const n = (u: number) => 5 * 100 ** u; // 5 → 500 samples
  const rad = (u: number) => Math.min(0.85, Math.sqrt(Math.log(2 / delta) / (2 * n(u))) * 1.0);
  const prof = range(49).map((i): [number, number] => [rad(i / 48), lerp(-1.15, 1.15, i / 48)]);
  const outer = prof.map(([r, y]): [number, number] => [r + 0.035, y]);
  const horn = lathe([...prof, ...outer.reverse(), prof[0]], plasterShell, [0, 0, 0], Math.PI * 0.12, Math.PI * 1.36);
  horn.rotation.z = -Math.PI / 2; // axis along x, wide end left
  horn.position.y = 0.92;
  g.add(horn);
  const r = mulberry32(12);
  let s = 0, k = 0;
  const pts: P3[] = [];
  for (let i = 0; i <= 60; i++) {
    while (k < n(i / 60)) { s += r() < 0.5 ? 1 : 0; k++; }
    pts.push([lerp(-1.15, 1.3, i / 60), 0.92 + (s / k - 0.5) * 1.0, 0]);
  }
  g.add(tube(pts, 0.024, signal));
  g.add(block(1.9, 0.07, 0.7, plaster, [0, 0, 0]), rod([-0.75, 0.05, 0], [-0.75, 0.92 - rad(0.174) - 0.02, 0], 0.03, plaster), rod([0.75, 0.05, 0], [0.75, 0.92 - rad(0.826) - 0.02, 0], 0.03, plaster));
  return g;
}

const PAGES: [number, number][] = [[-0.72, -0.5], [0.05, -0.78], [0.78, -0.3], [0.5, 0.62], [-0.3, 0.75], [-0.02, 0]];
const LINKS: [number, number][] = [[0, 1], [0, 5], [1, 2], [1, 5], [2, 3], [2, 5], [3, 4], [3, 0], [4, 0], [5, 2], [5, 3], [1, 0]];
function markov(alpha: number) {
  const n = PAGES.length;
  let pi = PAGES.map(() => 1 / n);
  for (let k = 0; k < 200; k++) {
    const next = pi.map(() => (1 - alpha) / n);
    LINKS.forEach(([a, b]) => (next[b] += (alpha * pi[a]) / LINKS.filter(([x]) => x === a).length));
    pi = next;
  }
  const best = pi.indexOf(Math.max(...pi));
  const h = (i: number) => 0.12 + pi[i] * 3.6;
  const g = group(cylinder(1.12, 0.08, plaster, [0, 0, 0]));
  PAGES.forEach(([x, z], i) => g.add(cylinder(0.17, h(i), i === best ? signal : plaster, [x, 0.08, z])));
  LINKS.forEach(([a, b]) => {
    const [x1, z1] = PAGES[a], [x2, z2] = PAGES[b], y1 = h(a) + 0.08, y2 = h(b) + 0.08;
    const lift = 0.22 + 0.22 * Math.hypot(x2 - x1, z2 - z1);
    g.add(tube(range(13).map((i): P3 => { const t = i / 12; return [lerp(x1, x2, t), lerp(y1, y2, t) + lift * 4 * t * (1 - t), lerp(z1, z2, t)]; }), 0.015, plaster));
  });
  return g;
}

/* ----------------------------------------------------------- Information */

interface Tree { w: number; kids?: [Tree, Tree]; id?: number }
function sourceCoding(skew: number) {
  const raw = range(6).map((i) => Math.exp(-skew * i));
  const Z = raw.reduce((a, b) => a + b);
  let forest: Tree[] = raw.map((w, id) => ({ w: w / Z, id }));
  while (forest.length > 1) {
    forest.sort((a, b) => a.w - b.w);
    const [a, b, ...rest] = forest;
    forest = [...rest, { w: a.w + b.w, kids: [b, a] }];
  }
  const g = new Group();
  const width = (t: Tree): number => (t.kids ? width(t.kids[0]) + width(t.kids[1]) : 0.36);
  const depth = (t: Tree): number => (t.kids ? 1 + Math.max(...t.kids.map(depth)) : 0);
  const drop = Math.min(0.8, 1.9 / depth(forest[0]));
  let reach = 1, widest = 0;
  const hang = (t: Tree, x: number, y: number, z: number, angle: number) => {
    if (!t.kids) {
      widest = Math.max(widest, Math.hypot(x, z));
      const r = 0.24 * Math.cbrt(t.w);
      g.add(rod([x, y, z], [x, y - 0.1, z], 0.007, plaster), ball([x, y - 0.1 - r, z], r, t.id === 0 ? signal : plaster));
      return;
    }
    // Level arm: the pivot divides the beam so that weight × distance is equal on both sides.
    const [a, b] = t.kids;
    const span = reach * Math.min(1.45, 0.3 + 0.72 * (width(a) + width(b)));
    const la = (span * b.w) / t.w, lb = (span * a.w) / t.w;
    const c = Math.cos(angle), s = Math.sin(angle), yb = y - drop * 0.42;
    const A: P3 = [x - la * c, yb, z - la * s], B: P3 = [x + lb * c, yb, z + lb * s];
    g.add(rod([x, y, z], [x, yb, z], 0.007, plaster), rod(A, B, 0.018, plaster));
    hang(a, ...A, angle + 0.95);
    hang(b, ...B, angle + 0.95);
  };
  // Measure once, then shorten every beam by the same factor: it fits, and still balances.
  hang(forest[0], 0.1, 2.12, 0.1, 0.1);
  if (widest > 1.32) {
    disposeGroup(g);
    g.clear();
    reach = 1.32 / widest;
    hang(forest[0], 0.1, 2.12, 0.1, 0.1);
  }
  g.add(cylinder(0.62, 0.07, plaster, [-0.35, 0, -0.3]));
  g.add(tube([[-0.55, 0.04, -0.42], [-0.62, 1.2, -0.46], [-0.52, 1.95, -0.36], [-0.2, 2.2, -0.12], [0.1, 2.12, 0.1]], 0.032, plaster));
  return g;
}

function kl(d: number) {
  const X = 1.15, H = 1.9, base = 0.46;
  const xs = range(97).map((i) => i / 96);
  const p = (u: number) => phi(lerp(-3.6, 3.6, u) + d / 2);
  const q = (u: number) => phi(lerp(-3.6, 3.6, u) - d / 2);
  const x = (u: number) => lerp(-X, X, u);
  const profile = (f: (u: number) => number): [number, number][] => [[X, 0], ...xs.slice().reverse().map((u): [number, number] => [x(u), 0.06 + H * f(u)]), [-X, 0]];
  const g = group(slab(profile(p), 0.4, plaster, -0.62), slab(profile(q), 0.4, plaster, -0.12));
  g.add(block(2 * X, base - 0.02, 0.3, plaster, [0, 0, 0.55], 0.01));
  // p·log(p/q) for unit Gaussians, thickened a little so the zero parts stay visible.
  const it = (u: number) => p(u) * Math.log(p(u) / q(u)) * 1.25;
  const g2 = slab([...xs.map((u): [number, number] => [x(u), base + Math.max(it(u), 0) + 0.012]), ...xs.slice().reverse().map((u): [number, number] => [x(u), base + Math.min(it(u), 0) - 0.012])], 0.34, signal, 0.55);
  g.add(g2);
  return g;
}

function softmax(T: number) {
  const z = [1, 0.42, 0];
  const corners: [number, number][] = [[-1.1, 0.72], [1.1, 0.72], [0, -1.12]];
  const obj = (p: number[]) => p.reduce((s, pi, i) => s + pi * z[i] - (pi > 1e-9 ? T * pi * Math.log(pi) : 0), 0);
  const lse = T * Math.log(z.reduce((s, v) => s + Math.exp(v / T), 0));
  const scale = 1.15 / lse;
  // The unit square folds onto the triangle of probability splits.
  const bary = (u: number, v: number) => [(1 - u) * v, u * v, 1 - v];
  const place = (p: number[]): [number, number] => [p.reduce((s, pi, i) => s + pi * corners[i][0], 0), p.reduce((s, pi, i) => s + pi * corners[i][1], 0)];
  const g = group(cast((u, v) => 0.12 + scale * obj(bary(u, v)), { n: 72, lines: 9, place: (u, v) => place(bary(u, v)) }));
  const star = z.map((v) => Math.exp(v / T) / z.reduce((s, w) => s + Math.exp(w / T), 0));
  const [x, zz] = place(star);
  const y = 0.12 + scale * lse;
  g.add(ball([x, y + 0.1, zz], 0.1, signal));
  return g;
}

/* -------------------------------------------------------------- Learning */

function universal(N: number) {
  const f = (x: number, z: number) => 0.62 + 0.3 * Math.sin(2.6 * x + 0.6) * Math.cos(1.9 * z) + 0.22 * Math.cos(3.1 * z - 1.2 * x);
  const g = new Group();
  const s = 1.9 / N;
  const inst = new InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 1, 0.02), plaster, N * N);
  inst.castShadow = inst.receiveShadow = true;
  const m = new Matrix4();
  range(N * N).forEach((k) => {
    const x = -0.95 + s * ((k % N) + 0.5), z = -0.95 + s * (Math.floor(k / N) + 0.5), h = f(x, z);
    m.makeScale(s * 0.985, h, s * 0.985).setPosition(x, h / 2, z);
    inst.setMatrixAt(k, m);
  });
  g.add(inst);
  [-0.95, 0, 0.95].forEach((z) => g.add(tube(range(41).map((i): P3 => { const x = lerp(-0.95, 0.95, i / 40); return [x, f(x, z) + 0.02, z]; }), 0.02, signal)));
  return g;
}

function backprop(input: number) {
  const sizes = [3, 5, 4, 1];
  const r = mulberry32(41);
  const W = sizes.slice(1).map((n, l) => range(n).map(() => range(sizes[l]).map(() => (r() * 2 - 1) * 1.3)));
  const act: number[][] = [[input, 0.6 - input * 0.4, 1]];
  W.forEach((w, l) => act.push(w.map((row) => Math.tanh(row.reduce((s, k, i) => s + k * act[l][i], 0)))));
  // Backward pass for L = ½(y − 1)².
  const delta: number[][] = [];
  delta[3] = [(act[3][0] - 1) * (1 - act[3][0] ** 2)];
  for (let l = 2; l >= 1; l--) delta[l] = range(sizes[l]).map((i) => (1 - act[l][i] ** 2) * range(sizes[l + 1]).reduce((s, j) => s + W[l][j][i] * delta[l + 1][j], 0));
  const grad = W.map((w, l) => w.map((row, j) => row.map((_, i) => Math.abs(delta[l + 1][j] * act[l][i]))));
  const gmax = Math.max(...grad.flat(2), 1e-9);
  const pos = (l: number, i: number): P3 => {
    const n = sizes[l], a = (i / n) * Math.PI * 2 + l * 0.7, rad = n === 1 ? 0 : 0.3 + 0.06 * n;
    return [lerp(-1.05, 1.05, l / 3), 0.92 + Math.sin(a) * rad, Math.cos(a) * rad];
  };
  const g = group(block(2.4, 0.07, 0.5, plaster, [0, 0, 0]));
  sizes.forEach((n, l) => {
    range(n).forEach((i) => g.add(ball(pos(l, i), l === 3 ? 0.13 : 0.085, plaster)));
    const low = range(n).map((i) => pos(l, i)).sort((a, b) => a[1] - b[1])[0];
    g.add(rod([low[0], 0.05, low[2]], low, 0.016, plaster));
  });
  grad.forEach((w, l) => w.forEach((row, j) => row.forEach((k, i) => {
    const t = Math.sqrt(k / gmax);
    g.add(rod(pos(l, i), pos(l + 1, j), t > 0.12 ? 0.006 + 0.034 * t : 0.006, t > 0.12 ? signal : plaster));
  })));
  return g;
}

function gradientDescent(eta: number) {
  const a = 0.13, S = 1.05;
  const f = (x: number, z: number) => 0.16 + 0.86 * (a * x * x + z * z);
  const g = group(cast((u, v) => f(lerp(-1, 1, u), lerp(-1, 1, v)), { w: 2 * S, d: 2 * S, n: 64, lines: 10 }));
  const pts: P3[] = [];
  let x = -0.86, z = eta > 2 ? -0.22 : -0.88;
  for (let k = 0; k < 46 && Math.abs(z) <= 1; k++) {
    pts.push([x * S, f(x, z) + 0.03, z * S]);
    x -= eta * a * x;
    z -= eta * z;
    if (Math.hypot(x, z) < 0.015) break;
  }
  g.add(path(pts, 0.014, signal, 0.034), ball(pts[pts.length - 1], 0.075, signal));
  return g;
}

/* ----------------------------------------------------------------- Space */

function eckartYoung(k: number) {
  const s = [1.05, 0.62, 0.42];
  const g = new Group();
  const egg = new Group();
  const shell = (e: number) => { const m = mesh(new SphereGeometry(1, 64, 40, Math.PI * 0.86, Math.PI * 1.36), plasterShell); m.scale.set(s[0] + e, s[1] + e, s[2] + e); return m; };
  egg.add(shell(0.05), shell(0.015));
  const kept = mesh(new SphereGeometry(1, 64, 40), signal);
  kept.scale.set(s[0], k >= 2 ? s[1] : 0.028, k >= 3 ? s[2] : 0.028);
  egg.add(kept);
  egg.rotation.set(0.12, 0, 0.32);
  egg.position.y = 1.02;
  g.add(egg, cylinder(0.5, 0.07, plaster, [0, 0, 0]), rod([0, 0.05, 0], [0, 0.4, 0], 0.045, plaster));
  return g;
}

function johnson(angle: number) {
  const r = mulberry32(8);
  const t = (angle * Math.PI) / 180;
  const pts = range(26).map((): P3 => {
    let p: P3;
    do p = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]; while (Math.hypot(...p) > 1);
    return p;
  });
  pts[0] = [-0.72, 0.3, 0.25];
  pts[1] = [0.62, -0.12, -0.5];
  const turned = pts.map(([x, y, z]): P3 => [x * 0.86, 1.28 + 0.62 * (y * Math.cos(t) - z * Math.sin(t)), 0.86 * (y * Math.sin(t) + z * Math.cos(t))]);
  const g = group(block(2.15, 0.09, 2.15, plaster, [0, 0, 0], 0.03));
  turned.forEach(([x, y, z], i) => {
    const m = i < 2 ? signal : plaster, rad = i < 2 ? 0.075 : 0.055;
    g.add(ball([x, y, z], rad, m), rod([x, 0.09, z], [x, y, z], 0.0055, plaster), cylinder(rad, 0.022, m, [x, 0.088, z]));
  });
  const [A, B] = turned;
  g.add(rod(A, B, 0.026, signal), rod([A[0], 0.11, A[2]], [B[0], 0.11, B[2]], 0.026, signal));
  return g;
}

function rope(offset: number) {
  const M = 22, th = 0.42, R = 0.62;
  const y = (m: number) => 0.2 + (m / M) * 1.85;
  const at = (m: number, ph: number): P3 => [R * Math.cos(m * th + ph), y(m), R * Math.sin(m * th + ph)];
  const strand = (ph: number) => tube(range(M * 4 + 1).map((i) => at(i / 4, ph)), 0.042, plaster);
  const g = group(cylinder(0.86, 0.08, plaster, [0, 0, 0]), strand(0), strand(2.2));
  range(M + 1).forEach((m) => g.add(ball(at(m, 0), 0.06, plaster), ball(at(m, 2.2), 0.06, plaster)));
  for (let m = 0; m + offset <= M; m += Math.max(3, Math.ceil((M - offset) / 5))) g.add(rod(at(m, 0), at(m + offset, 2.2), 0.026, signal), ball(at(m, 0), 0.075, signal), ball(at(m + offset, 2.2), 0.075, signal));
  return g;
}

/* -------------------------------------------------------------- Strategy */

function bellman(K: number) {
  const n = 6, goal = 5, walls = new Set([8, 14, 21, 22, 27]);
  const mv: [number, number][] = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  const to = (s: number, [dr, dc]: [number, number]) => {
    const r = Math.floor(s / n) + dr, c = (s % n) + dc, t = r * n + c;
    return r < 0 || c < 0 || r >= n || c >= n || walls.has(t) ? s : t;
  };
  let V: number[] = range(n * n).map(() => 0);
  for (let k = 0; k < K; k++) V = V.map((_, s) => (s === goal ? 1 : walls.has(s) ? 0 : Math.max(...mv.map((m) => 0.9 * V[to(s, m)]))));
  const w = 2.05 / n;
  const h = (s: number) => 0.14 + V[s] * 1.15;
  const c = (s: number): [number, number] => [-1.025 + w * ((s % n) + 0.5), -1.025 + w * (Math.floor(s / n) + 0.5)];
  const g = new Group();
  V.forEach((_, s) => { if (!walls.has(s)) { const [x, z] = c(s); g.add(block(w * 0.96, h(s), w * 0.96, s === goal ? signal : plaster, [x, 0, z], 0.018)); } });
  const route: P3[] = [];
  let s = 30;
  for (let i = 0; i < 24; i++) {
    const [x, z] = c(s);
    route.push([x, h(s) + 0.05, z]);
    if (s === goal) break;
    const nx = mv.map((m) => to(s, m)).sort((a, b) => V[b] - V[a])[0];
    if (V[nx] <= V[s]) break;
    // climb straight up the riser, then across
    route.push([x, h(nx) + 0.05, z]);
    s = nx;
  }
  g.add(path(route, 0.03, signal, 0.03), ball(route[0], 0.085, signal));
  return g;
}

function ucb(T: number) {
  const mu = [0.42, 0.66, 0.3, 0.55, 0.48];
  const r = mulberry32(19);
  const n = mu.map(() => 1), s = mu.map((m) => (r() < m ? 1 : 0));
  const top = (i: number, t: number) => s[i] / n[i] + Math.sqrt((2 * Math.log(t)) / n[i]);
  const pick = (t: number) => mu.map((_, i) => top(i, t)).reduce((b, v, i, a) => (v > a[b] ? i : b), 0);
  for (let t = 6; t <= T; t++) { const a = pick(t); n[a]++; s[a] += r() < mu[a] ? 1 : 0; }
  const next = pick(T + 1), H = 0.95;
  const g = group(block(2.4, 0.08, 0.72, plaster, [0, 0, 0]));
  mu.forEach((_, i) => {
    const x = lerp(-0.92, 0.92, i / 4), mean = 0.08 + Math.max(0.04, (s[i] / n[i]) * H), cap = Math.min(2.05, 0.08 + top(i, T + 1) * H);
    const m = i === next ? signal : plaster;
    g.add(cylinder(0.17, mean - 0.08, plaster, [x, 0.08, 0]), rod([x, mean, 0], [x, cap, 0], 0.024, m), cylinder(0.12, 0.035, m, [x, cap, 0]));
  });
  return g;
}

function minimax(a: number) {
  const b = 0.95, c = 0.93, d = 0.7;
  const val = (p: number, q: number) => p * (q * a + (1 - q) * b) + (1 - p) * (q * c + (1 - q) * d);
  const lo = Math.min(a, d), hi = b;
  const h = (p: number, q: number) => 0.16 + ((val(p, q) - lo) / (hi - lo)) * 1.15;
  const D = a - b - c + d, ps = (d - c) / D, qs = (d - b) / D;
  const X = (p: number) => (p - 0.5) * 2.05;
  const g = group(cast((u, v) => h(u, v), { w: 2.05, d: 2.05, n: 56, lines: 10 }));
  const y = h(ps, qs) + 0.012;
  g.add(rod([X(ps), y, X(0)], [X(ps), y, X(1)], 0.024, signal), rod([X(0), y, X(qs)], [X(1), y, X(qs)], 0.024, signal), ball([X(ps), y, X(qs)], 0.1, signal));
  return g;
}

const KING: [number, number][] = [[0, 0], [0.33, 0], [0.34, 0.05], [0.32, 0.1], [0.27, 0.13], [0.29, 0.17], [0.24, 0.22], [0.17, 0.34], [0.135, 0.52], [0.12, 0.72], [0.125, 0.84], [0.22, 0.87], [0.225, 0.9], [0.15, 0.93], [0.17, 0.96], [0.14, 0.99], [0.165, 1.08], [0.215, 1.24], [0.2, 1.27], [0.1, 1.33], [0.05, 1.35], [0, 1.355]];
function zermelo(fate: number) {
  const g = new Group();
  const t = 0.68;
  const king = (mat: typeof plaster) => {
    const k = group(lathe(KING, mat), block(0.055, 0.2, 0.055, mat, [0, 1.33, 0], 0.012), block(0.15, 0.055, 0.055, mat, [0, 1.41, 0], 0.012));
    return k;
  };
  const wAt = 6, bAt = 2; // squares, row-major on the 3×3 corner of a board
  const falls = fate > 0 ? [bAt] : fate < 0 ? [wAt] : [wAt, bAt];
  range(9).forEach((i) => g.add(block(t * 0.98, (i % 2) * 0.03 + 0.1, t * 0.98, falls.includes(i) ? signal : plaster, [(i % 3 - 1) * t, 0, (Math.floor(i / 3) - 1) * t], 0.012)));
  const set = (k: Group, sq: number, down: boolean, dir: number) => {
    k.position.set((sq % 3 - 1) * t, 0.1, (Math.floor(sq / 3) - 1) * t);
    if (down) { k.rotation.set(0, dir, Math.PI / 2 - 0.07, 'YXZ'); k.position.y = 0.42; }
    g.add(k);
  };
  set(king(plaster), wAt, fate < 0, Math.PI * 0.95);
  set(king(dark), bAt, fate > 0, Math.PI * 0.12);
  return g;
}

/* --------------------------------------------------------------- Markets */

function kelly(b: number) {
  const P = (v: number) => lerp(0.9, 0.42, v);
  const F = (u: number) => u * 0.97;
  const g0 = (f: number, p: number) => p * Math.log(1 + b * f) + (1 - p) * Math.log(1 - f);
  const peak = Math.max(0.2, g0(clamp(0.9 - 0.1 / b, 0, 0.97), 0.9));
  const h = (f: number, p: number) => 0.62 + clamp((g0(f, p) / peak) * 0.95, -0.56, 1.2);
  const W = 2.05, X = (f: number) => (f / 0.97 - 0.5) * W, Zz = (p: number) => ((0.9 - p) / 0.48 - 0.5) * W;
  const g = group(cast((u, v) => h(F(u), P(v)), { w: W, d: W, n: 80, lines: 10 }));
  const ridge = range(41).map((i) => P(i / 40)).map((p): [number, number] => [p - (1 - p) / b, p]).filter(([f]) => f >= 0 && f <= 0.97);
  g.add(tube(ridge.map(([f, p]): P3 => [X(f), h(f, p) + 0.015, Zz(p)]), 0.028, signal));
  return g;
}

function blackScholes(sigma: number) {
  const K = 100, r = 0.03, S = (u: number) => lerp(52, 148, u), tau = (v: number) => v * v * 1.5;
  const C = (s: number, t: number) => {
    if (t < 1e-4) return Math.max(s - K, 0);
    const q = sigma * Math.sqrt(t), d1 = (Math.log(s / K) + (r + (sigma * sigma) / 2) * t) / q;
    return s * Phi(d1) - K * Math.exp(-r * t) * Phi(d1 - q);
  };
  const h = (u: number, v: number) => 0.14 + C(S(u), tau(v)) * 0.0215;
  const g = group(cast(h, { w: 2.1, d: 1.9, n: 72, lines: 10 }));
  g.add(tube(range(41).map((i): P3 => [lerp(-1.05, 1.05, i / 40), h(i / 40, 1) + 0.012, 0.955]), 0.028, signal));
  return g;
}

/* ---------------------------------------------------------------- Limits */

function pvsnp(n: number) {
  // Depth-first maze on an n×n grid; the solution is found by exhaustive search.
  const r = mulberry32(n * 101 + 5), N = 2 * n + 1;
  const open = new Set<number>();
  const id = (x: number, y: number) => y * N + x;
  const stack: [number, number][] = [[1, 1]];
  open.add(id(1, 1));
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = [[2, 0], [-2, 0], [0, 2], [0, -2]].filter(([dx, dy]) => x + dx > 0 && y + dy > 0 && x + dx < N && y + dy < N && !open.has(id(x + dx, y + dy)));
    if (!next.length) { stack.pop(); continue; }
    const [dx, dy] = next[Math.floor(r() * next.length)];
    open.add(id(x + dx / 2, y + dy / 2)).add(id(x + dx, y + dy));
    stack.push([x + dx, y + dy]);
  }
  open.add(id(1, 0)).add(id(N - 2, N - 1));
  const prev = new Map<number, number>([[id(1, 0), -1]]);
  const queue = [id(1, 0)];
  for (const c of queue) for (const d of [1, -1, N, -N]) if (open.has(c + d) && !prev.has(c + d)) { prev.set(c + d, c); queue.push(c + d); }
  const route: number[] = [];
  for (let c = id(N - 2, N - 1); c >= 0; c = prev.get(c)!) route.push(c);
  const s = 2.15 / N, H = 0.17, xy = (c: number): [number, number] => [-1.075 + s * ((c % N) + 0.5), -1.075 + s * (Math.floor(c / N) + 0.5)];
  const walls = range(N * N).filter((c) => !open.has(c));
  const inst = new InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 1, 0.01), plaster, walls.length);
  inst.castShadow = inst.receiveShadow = true;
  const m = new Matrix4();
  walls.forEach((c, i) => { const [x, z] = xy(c); inst.setMatrixAt(i, m.makeScale(s * 1.01, H, s * 1.01).setPosition(x, 0.1 + H / 2, z)); });
  const g = group(block(2.3, 0.1, 2.3, plaster, [0, 0, 0], 0.03), inst);
  const w = Math.max(0.018, s * 0.27);
  g.add(path(route.map((c): P3 => { const [x, z] = xy(c); return [x, 0.1 + w, z]; }), w, signal));
  const [ex, ez] = xy(route[0]), [sx, sz] = xy(route[route.length - 1]);
  g.add(ball([ex, 0.1 + s * 0.45, ez + s * 0.2], s * 0.45, signal), ball([sx, 0.1 + s * 0.45, sz - s * 0.2], s * 0.45, signal));
  g.scale.setScalar(0.94);
  return g;
}

export const MODELS: Record<VizKey, (dial: number) => Group> = {
  bayes, clt, hoeffding, markov,
  'source-coding': sourceCoding, kl, softmax,
  'universal-approximation': universal, backprop, 'gradient-descent': gradientDescent,
  'eckart-young': eckartYoung, 'johnson-lindenstrauss': johnson, rope,
  bellman, ucb, minimax, zermelo,
  kelly, 'black-scholes': blackScholes,
  'p-vs-np': pvsnp,
};

/** Every object is built to stand inside this sphere. */
export const BOUND = { center: v3([0, 0.82, 0]), radius: 1.74 };
