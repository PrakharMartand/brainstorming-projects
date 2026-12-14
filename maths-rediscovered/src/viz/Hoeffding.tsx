import { useMemo, useState } from 'react';
import { mulberry32 } from '../lib/rng';
import { C, linePath, Note, Readout, Readouts, Slider, VizLayout } from './kit';

const RUNS = 40;
const NMAX = 1000;

/**
 * 40 independent "benchmark runs": running accuracy of a model whose true
 * accuracy is p. Hoeffding's band ±√(ln(2/δ)/2n) must contain the running mean
 * for at least a 1 − δ fraction of runs at any fixed n.
 */
export default function Hoeffding() {
  const [p, setP] = useState(0.72);
  const [delta, setDelta] = useState(0.05);
  const [seed, setSeed] = useState(1);
  const [nEval, setNEval] = useState(500);

  const runs = useMemo(() => {
    const r = mulberry32(seed * 17 + Math.round(p * 1000));
    return Array.from({ length: RUNS }, () => {
      let s = 0;
      const path = new Float64Array(NMAX);
      for (let i = 0; i < NMAX; i++) {
        s += r() < p ? 1 : 0;
        path[i] = s / (i + 1);
      }
      return path;
    });
  }, [p, seed]);

  const band = (n: number) => Math.sqrt(Math.log(2 / delta) / (2 * n));
  const outside = runs.filter((path) => Math.abs(path[nEval - 1] - p) > band(nEval)).length;
  const needed = (eps: number) => Math.ceil(Math.log(2 / delta) / (2 * eps * eps));

  const sx = (n: number) => 46 + (Math.log10(n) / 3) * 530;
  const sy = (v: number) => 20 + (1 - (v - (p - 0.5)) / 1) * 250;
  const clampY = (v: number) => sy(Math.min(Math.max(v, p - 0.5), p + 0.5));
  const ns = Array.from({ length: 120 }, (_, i) => Math.max(1, Math.round(10 ** ((i / 119) * 3))));

  return (
    <VizLayout
      stage={
        <svg viewBox="0 0 600 300" role="img" aria-label="Running means of 40 runs inside a Hoeffding confidence band">
          <path
            d={`${linePath(ns.map((n) => [sx(n), clampY(p + band(n))]))}L${[...ns].reverse().map((n) => `${sx(n).toFixed(2)},${clampY(p - band(n)).toFixed(2)}`).join('L')}Z`}
            fill={C.greenSoft}
            stroke="none"
          />
          {runs.map((path, k) => (
            <path key={k} d={linePath(ns.map((n) => [sx(n), clampY(path[n - 1])]))} fill="none" stroke={Math.abs(path[nEval - 1] - p) > band(nEval) ? C.accent : C.blue} strokeWidth={1} opacity={0.5} />
          ))}
          <line x1={sx(1)} x2={sx(NMAX)} y1={sy(p)} y2={sy(p)} stroke={C.ink} strokeDasharray="4 3" />
          <line x1={sx(nEval)} x2={sx(nEval)} y1={20} y2={270} stroke={C.ink} strokeWidth={1.2} />
          <text className="svg-label-mono" x={sx(nEval) + 4} y={30}>n = {nEval}</text>
          <line x1={46} x2={576} y1={270} y2={270} stroke={C.ruleStrong} />
          {[1, 10, 100, 1000].map((n) => (
            <text key={n} className="svg-label-mono" x={sx(n)} y={286} textAnchor="middle">{n}</text>
          ))}
          <text className="svg-label" x={50} y={16}>Running accuracy of {RUNS} independent evaluations (log n)</text>
        </svg>
      }
      controls={
        <>
          <Slider label="True accuracy p" value={p} min={0.05} max={0.95} step={0.01} onChange={setP} />
          <Slider label="Failure probability δ" value={delta} min={0.01} max={0.3} step={0.01} onChange={setDelta} />
          <Slider label="Inspect at n" value={nEval} min={10} max={1000} step={10} onChange={setNEval} />
          <button className="btn btn-sm" onClick={() => setSeed(seed + 1)}>New runs</button>
          <Readouts>
            <Readout label="Half-width at n" value={`±${(band(nEval) * 100).toFixed(2)} pts`} hl />
            <Readout label="Runs outside band" value={`${outside} / ${RUNS} (≤ ${(delta * RUNS).toFixed(1)} expected)`} />
            <Readout label="n for ±1 pt" value={needed(0.01).toLocaleString()} />
            <Readout label="n for ±3 pts" value={needed(0.03).toLocaleString()} />
          </Readouts>
          <Note>Hoeffding makes no assumption beyond boundedness, so the band is conservative — usually no run escapes it. That is the price of a guarantee that holds for every distribution.</Note>
        </>
      }
    />
  );
}
