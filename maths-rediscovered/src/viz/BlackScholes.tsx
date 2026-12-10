import { useMemo, useState } from 'react';
import { gaussian, mulberry32, normCdf } from '../lib/rng';
import { C, linePath, Note, Readout, Readouts, Slider, VizLayout } from './kit';

export function bsCall(S: number, K: number, r: number, sigma: number, T: number) {
  const d1 = (Math.log(S / K) + (r + (sigma * sigma) / 2) * T) / (sigma * Math.sqrt(T));
  const d2 = d1 - sigma * Math.sqrt(T);
  return { price: S * normCdf(d1) - K * Math.exp(-r * T) * normCdf(d2), delta: normCdf(d1), d1, d2 };
}

const STEPS = 60;
const SHOWN = 36;
const MC = 20000;

export default function BlackScholes() {
  const [S, setS] = useState(100);
  const [K, setK] = useState(105);
  const [sigma, setSigma] = useState(0.25);
  const [r, setR] = useState(0.04);
  const [T, setT] = useState(1);
  const [seed, setSeed] = useState(2);

  const bs = bsCall(S, K, r, sigma, T);

  const { paths, running } = useMemo(() => {
    const rnd = mulberry32(seed);
    const dt = T / STEPS;
    const drift = (r - 0.5 * sigma * sigma) * dt;
    const vol = sigma * Math.sqrt(dt);
    const paths: number[][] = [];
    for (let i = 0; i < SHOWN; i++) {
      let s = S;
      const p = [s];
      for (let k = 0; k < STEPS; k++) p.push((s *= Math.exp(drift + vol * gaussian(rnd))));
      paths.push(p);
    }
    // Monte Carlo price using the exact terminal distribution (Itô ⇒ log-normal)
    const running: [number, number][] = [];
    let sum = 0;
    const disc = Math.exp(-r * T);
    for (let n = 1; n <= MC; n++) {
      const ST = S * Math.exp((r - 0.5 * sigma * sigma) * T + sigma * Math.sqrt(T) * gaussian(rnd));
      sum += Math.max(ST - K, 0);
      if (n % 100 === 0) running.push([n, (disc * sum) / n]);
    }
    return { paths, running };
  }, [S, K, sigma, r, T, seed]);

  const all = paths.flat();
  const lo = Math.min(...all, K) * 0.95, hi = Math.max(...all, K) * 1.05;
  const px = (k: number) => 40 + (k / STEPS) * 250;
  const py = (v: number) => 260 - ((v - lo) / (hi - lo)) * 235;

  const mcVals = running.map(([, v]) => v);
  const mlo = Math.min(...mcVals.slice(5), bs.price) * 0.92, mhi = Math.max(...mcVals.slice(5), bs.price) * 1.08;
  const mx = (n: number) => 340 + (Math.log10(n) - 2) / (Math.log10(MC) - 2) * 250;
  const my = (v: number) => 260 - ((v - mlo) / (mhi - mlo)) * 235;
  const mcFinal = running[running.length - 1][1];

  return (
    <VizLayout
      stage={
        <svg viewBox="0 0 620 290" role="img" aria-label="Risk-neutral price paths and Monte Carlo convergence to the Black-Scholes price">
          <text className="svg-label" x={40} y={16}>Risk-neutral GBM paths, dS = rS dt + σS dW</text>
          <line x1={40} x2={290} y1={260} y2={260} stroke={C.ruleStrong} />
          {paths.map((p, i) => (
            <path key={i} d={linePath(p.map((v, k) => [px(k), py(v)]))} fill="none" stroke={p[STEPS] > K ? C.green : C.muted} strokeWidth={1} opacity={0.55} />
          ))}
          <line x1={40} x2={290} y1={py(K)} y2={py(K)} stroke={C.accent} strokeDasharray="5 3" />
          <text className="svg-label-mono" x={292} y={py(K)} dy="0.32em" style={{ fill: 'var(--accent)' }}>K</text>
          <text className="svg-label-mono" x={40} y={276}>t = 0</text>
          <text className="svg-label-mono" x={290} y={276} textAnchor="end">T = {T.toFixed(2)}y</text>

          <text className="svg-label" x={340} y={16}>Monte Carlo price vs closed form</text>
          <line x1={340} x2={590} y1={260} y2={260} stroke={C.ruleStrong} />
          <line x1={340} x2={590} y1={my(bs.price)} y2={my(bs.price)} stroke={C.accent} strokeWidth={1.6} />
          <path d={linePath(running.map(([n, v]) => [mx(n), my(v)]))} fill="none" stroke={C.blue} strokeWidth={1.8} />
          <text className="svg-label-mono" x={590} y={my(bs.price) - 6} textAnchor="end" style={{ fill: 'var(--accent)' }}>Black–Scholes {bs.price.toFixed(3)}</text>
          {[100, 1000, 10000].map((n) => (
            <text key={n} className="svg-label-mono" x={mx(n)} y={276} textAnchor="middle">{n.toLocaleString()}</text>
          ))}
          <text className="svg-label-mono" x={590} y={288} textAnchor="end">simulated paths (log)</text>
        </svg>
      }
      controls={
        <>
          <Slider label="Spot S₀" value={S} min={50} max={150} step={1} onChange={setS} />
          <Slider label="Strike K" value={K} min={50} max={150} step={1} onChange={setK} />
          <Slider label="Volatility σ" value={sigma} min={0.05} max={0.8} step={0.01} onChange={setSigma} format={(v) => `${(v * 100).toFixed(0)}%`} />
          <Slider label="Rate r" value={r} min={0} max={0.1} step={0.0025} onChange={setR} format={(v) => `${(v * 100).toFixed(2)}%`} />
          <Slider label="Maturity T (years)" value={T} min={0.05} max={3} step={0.05} onChange={setT} />
          <button className="btn btn-sm" onClick={() => setSeed(seed + 1)}>Re-simulate</button>
          <Readouts>
            <Readout label="Call price (closed form)" value={bs.price.toFixed(4)} hl />
            <Readout label={`Monte Carlo (${MC.toLocaleString()})`} value={mcFinal.toFixed(4)} />
            <Readout label="Delta ∂C/∂S = N(d₁)" value={bs.delta.toFixed(4)} />
            <Readout label="Risk-neutral P(S_T > K)" value={normCdf(bs.d2).toFixed(4)} />
          </Readouts>
          <Note>The price does not depend on the stock's real expected return — only on σ, r, T and the strike — because the option can be replicated by continuously holding Δ shares. Monte Carlo error shrinks like 1/√n.</Note>
        </>
      }
    />
  );
}
