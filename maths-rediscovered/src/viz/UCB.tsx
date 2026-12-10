import { useMemo, useState } from 'react';
import { mulberry32 } from '../lib/rng';
import { C, linePath, Note, Readout, Readouts, Slider, VizLayout } from './kit';

const T = 3000;
const RUNS = 24;

type Algo = 'ucb' | 'eps' | 'greedy';
const ALGOS: Record<Algo, { label: string; color: string }> = {
  ucb: { label: 'UCB1', color: C.accent },
  eps: { label: 'ε-greedy (ε = 0.1)', color: C.blue },
  greedy: { label: 'Greedy', color: C.amber },
};

function run(algo: Algo, means: number[], seed: number) {
  const r = mulberry32(seed);
  const K = means.length;
  const best = Math.max(...means);
  const n = new Array(K).fill(0);
  const s = new Array(K).fill(0);
  const regret = new Float64Array(T);
  let cum = 0;
  for (let t = 0; t < T; t++) {
    let a: number;
    if (t < K) a = t; // play each arm once
    else if (algo === 'ucb') {
      let bv = -Infinity;
      a = 0;
      for (let i = 0; i < K; i++) {
        const v = s[i] / n[i] + Math.sqrt((2 * Math.log(t + 1)) / n[i]);
        if (v > bv) { bv = v; a = i; }
      }
    } else if (algo === 'eps' && r() < 0.1) a = Math.floor(r() * K);
    else {
      let bv = -Infinity;
      a = 0;
      for (let i = 0; i < K; i++) if (s[i] / n[i] > bv) { bv = s[i] / n[i]; a = i; }
    }
    const reward = r() < means[a] ? 1 : 0;
    n[a]++;
    s[a] += reward;
    cum += best - means[a];
    regret[t] = cum;
  }
  return { regret, n };
}

const klBern = (p: number, q: number) => p * Math.log(p / q) + (1 - p) * Math.log((1 - p) / (1 - q));

export default function UCB() {
  const [gap, setGap] = useState(0.1);
  const [seed, setSeed] = useState(1);
  const means = useMemo(() => [0.5, 0.5 - gap, 0.5 - gap * 1.5, 0.5 - gap * 2, 0.5 - gap * 3].map((m) => Math.max(0.02, m)), [gap]);

  const results = useMemo(() => {
    const out = {} as Record<Algo, { avg: Float64Array; pulls: number[] }>;
    (Object.keys(ALGOS) as Algo[]).forEach((algo, ai) => {
      const avg = new Float64Array(T);
      const pulls = new Array(means.length).fill(0);
      for (let k = 0; k < RUNS; k++) {
        const { regret, n } = run(algo, means, seed * 1000 + k * 13 + ai);
        for (let t = 0; t < T; t++) avg[t] += regret[t] / RUNS;
        n.forEach((c, i) => (pulls[i] += c / RUNS));
      }
      out[algo] = { avg, pulls };
    });
    return out;
  }, [means, seed]);

  const lrConst = means.slice(1).reduce((s, m) => s + (means[0] - m) / klBern(m, means[0]), 0);
  const ymax = Math.max(...(Object.keys(ALGOS) as Algo[]).map((a) => results[a].avg[T - 1])) * 1.05;
  const sx = (t: number) => 46 + (t / T) * 380;
  const sy = (v: number) => 270 - (v / ymax) * 245;
  const ts = Array.from({ length: 150 }, (_, i) => Math.floor(((i + 1) / 150) * (T - 1)));

  return (
    <VizLayout
      stage={
        <svg viewBox="0 0 620 300" role="img" aria-label="Cumulative regret of bandit algorithms">
          <line x1={46} x2={426} y1={270} y2={270} stroke={C.ruleStrong} />
          <line x1={46} x2={46} y1={20} y2={270} stroke={C.ruleStrong} />
          <text className="svg-label" x={50} y={16}>Cumulative regret (mean of {RUNS} runs)</text>
          <text className="svg-label-mono" x={426} y={286} textAnchor="end">t = {T}</text>
          <path d={linePath(ts.map((t) => [sx(t), sy(lrConst * Math.log(t + 1))]))} fill="none" stroke={C.green} strokeDasharray="4 3" />
          {(Object.keys(ALGOS) as Algo[]).map((a) => (
            <g key={a}>
              <path d={linePath(ts.map((t) => [sx(t), sy(results[a].avg[t])]))} fill="none" stroke={ALGOS[a].color} strokeWidth={2.2} />
              <text className="svg-label-mono" x={sx(T) + 4} y={sy(results[a].avg[T - 1])} dy="0.32em" style={{ fill: ALGOS[a].color }}>{results[a].avg[T - 1].toFixed(0)}</text>
            </g>
          ))}
          <text className="svg-label-mono" x={sx(T * 0.55)} y={sy(lrConst * Math.log(T * 0.55)) + 14} style={{ fill: 'var(--green)' }}>Lai–Robbins c·ln t</text>
          <g transform="translate(470,30)">
            <text className="svg-label">UCB1 pulls per arm</text>
            {means.map((m, i) => (
              <g key={i} transform={`translate(0,${16 + i * 34})`}>
                <text className="svg-label-mono" y={10}>μ={m.toFixed(2)}</text>
                <rect x={0} y={14} width={130} height={10} fill={C.paper2} />
                <rect x={0} y={14} width={(130 * results.ucb.pulls[i]) / T} height={10} fill={i === 0 ? C.green : C.accent} />
                <text className="svg-label-mono" x={134} y={23}>{Math.round(results.ucb.pulls[i])}</text>
              </g>
            ))}
          </g>
          <g transform="translate(60,40)">
            {(Object.keys(ALGOS) as Algo[]).map((a, i) => (
              <text key={a} className="svg-label" y={i * 15} style={{ fill: ALGOS[a].color }}>— {ALGOS[a].label}</text>
            ))}
          </g>
        </svg>
      }
      controls={
        <>
          <Slider label="Gap between arms Δ" value={gap} min={0.02} max={0.15} step={0.01} onChange={setGap} />
          <button className="btn btn-sm" onClick={() => setSeed(seed + 1)}>Re-run</button>
          <Readouts>
            <Readout label="UCB1 regret" value={results.ucb.avg[T - 1].toFixed(1)} hl />
            <Readout label="ε-greedy regret" value={results.eps.avg[T - 1].toFixed(1)} />
            <Readout label="Greedy regret" value={results.greedy.avg[T - 1].toFixed(1)} />
            <Readout label="Best arm share (UCB1)" value={`${((results.ucb.pulls[0] / T) * 100).toFixed(1)}%`} />
          </Readouts>
          <Note>Greedy can lock onto a bad arm forever (linear regret); ε-greedy keeps paying for exploration at a fixed rate (also linear). UCB1's optimism bonus shrinks as √(ln t / n), giving logarithmic regret — the best possible order.</Note>
        </>
      }
    />
  );
}
