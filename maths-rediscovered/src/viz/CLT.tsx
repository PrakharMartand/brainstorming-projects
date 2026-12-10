import { useMemo, useState } from 'react';
import { mulberry32, normCdf, normPdf } from '../lib/rng';
import { C, linePath, Note, Readout, Readouts, Segmented, Slider, VizLayout } from './kit';

type Dist = 'die' | 'uniform' | 'exponential' | 'bimodal' | 'loss';
const DISTS: Record<Dist, { label: string; mu: number; sd: number; draw: (r: () => number) => number }> = {
  die: { label: 'Fair die', mu: 3.5, sd: Math.sqrt(35 / 12), draw: (r) => 1 + Math.floor(r() * 6) },
  uniform: { label: 'Uniform', mu: 0.5, sd: Math.sqrt(1 / 12), draw: (r) => r() },
  exponential: { label: 'Exponential', mu: 1, sd: 1, draw: (r) => -Math.log(1 - r()) },
  bimodal: { label: 'Coin 0/1 (p=.1)', mu: 0.1, sd: Math.sqrt(0.09), draw: (r) => (r() < 0.1 ? 1 : 0) },
  loss: { label: 'Per-token loss', mu: 2.2, sd: 1.9, draw: (r) => { const g = -Math.log(1 - r()); return 0.3 + 1.9 * g; } },
};
const TRIALS = 5000;

export default function CLT() {
  const [dist, setDist] = useState<Dist>('exponential');
  const [n, setN] = useState(5);
  const [seed, setSeed] = useState(3);
  const D = DISTS[dist];

  const zs = useMemo(() => {
    const r = mulberry32(seed * 31 + n);
    const out = new Float64Array(TRIALS);
    for (let t = 0; t < TRIALS; t++) {
      let s = 0;
      for (let i = 0; i < n; i++) s += D.draw(r);
      out[t] = (s / n - D.mu) / (D.sd / Math.sqrt(n));
    }
    return Array.from(out).sort((a, b) => a - b);
  }, [D, n, seed]);

  // Kolmogorov–Smirnov distance to N(0,1)
  let ks = 0;
  zs.forEach((z, i) => { ks = Math.max(ks, Math.abs((i + 1) / TRIALS - normCdf(z)), Math.abs(i / TRIALS - normCdf(z))); });
  // Berry–Esseen: sup|F_n − Φ| ≤ C·ρ/(σ³√n), C ≤ 0.4748 (Shevtsova 2011)
  const rho = useMemo(() => {
    const r = mulberry32(5);
    let s = 0;
    for (let i = 0; i < 20000; i++) s += Math.abs(D.draw(r) - D.mu) ** 3;
    return s / 20000;
  }, [D]);
  const be = (0.4748 * rho) / (D.sd ** 3 * Math.sqrt(n));

  const lo = -4, hi = 4, bins = 48, w = (hi - lo) / bins;
  const hist = new Array(bins).fill(0);
  zs.forEach((z) => { if (z >= lo && z < hi) hist[Math.floor((z - lo) / w)]++; });
  const dens = hist.map((h) => h / (TRIALS * w));
  const ymax = Math.max(0.5, ...dens) * 1.08;
  const sx = (v: number) => 40 + ((v - lo) / (hi - lo)) * 540;
  const sy = (v: number) => 270 - (v / ymax) * 245;

  return (
    <VizLayout
      stage={
        <svg viewBox="0 0 600 300" role="img" aria-label="Histogram of standardized sample means versus the normal curve">
          {dens.map((d, i) => (
            <rect key={i} x={sx(lo + i * w) + 0.5} y={sy(d)} width={540 / bins - 1} height={270 - sy(d)} fill={C.blue} opacity={0.55} />
          ))}
          <path d={linePath(Array.from({ length: 200 }, (_, i) => { const z = lo + (i * (hi - lo)) / 199; return [sx(z), sy(normPdf(z))]; }))} fill="none" stroke={C.accent} strokeWidth={2.4} />
          <line x1={40} x2={580} y1={270} y2={270} stroke={C.ruleStrong} />
          {[-3, -2, -1, 0, 1, 2, 3].map((v) => (
            <text key={v} className="svg-label-mono" x={sx(v)} y={286} textAnchor="middle">{v}</text>
          ))}
          <text className="svg-label" x={44} y={18}>Standardised mean √n(X̄ₙ − μ)/σ over {TRIALS.toLocaleString()} experiments</text>
          <text className="svg-label" x={44} y={34} style={{ fill: 'var(--accent)' }}>— standard normal density</text>
        </svg>
      }
      controls={
        <>
          <Segmented label="Underlying distribution" value={dist} options={(Object.keys(DISTS) as Dist[]).map((d) => ({ value: d, label: DISTS[d].label }))} onChange={setDist} />
          <Slider label="Sample size n" value={n} min={1} max={100} step={1} onChange={setN} />
          <button className="btn btn-sm" onClick={() => setSeed(seed + 1)}>Re-run experiments</button>
          <Readouts>
            <Readout label="KS distance to N(0,1)" value={ks.toFixed(4)} hl />
            <Readout label="Berry–Esseen bound" value={be.toFixed(4)} />
          </Readouts>
          <Note>Whatever the starting shape — skewed, discrete, lopsided — the standardised average snaps to the bell curve. Skewed sources (try the 0/1 coin) need larger n; Berry–Esseen quantifies how much larger.</Note>
        </>
      }
    />
  );
}
