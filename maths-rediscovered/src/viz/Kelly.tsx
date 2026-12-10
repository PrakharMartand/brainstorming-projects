import { useMemo, useState } from 'react';
import { mulberry32 } from '../lib/rng';
import { C, linePath, Note, Readout, Readouts, Slider, VizLayout } from './kit';

const BETS = 400;
const PATHS = 30;

export default function Kelly() {
  const [p, setP] = useState(0.55);
  const [b, setB] = useState(1);
  const [seed, setSeed] = useState(4);

  const fStar = Math.max(0, p - (1 - p) / b);
  const g = (f: number) => p * Math.log(1 + b * f) + (1 - p) * Math.log(1 - f);
  const fracs = [
    { label: '½ Kelly', f: fStar / 2, color: C.blue },
    { label: 'Kelly f*', f: fStar, color: C.green },
    { label: '2× Kelly', f: Math.min(0.99, 2 * fStar), color: C.accent },
  ];

  const sims = useMemo(() => {
    const r = mulberry32(seed);
    const outcomes = Array.from({ length: PATHS }, () => Array.from({ length: BETS }, () => r() < p));
    return fracs.map(({ f }) =>
      outcomes.map((o) => {
        let lw = 0;
        return o.map((win) => (lw += Math.log(win ? 1 + b * f : 1 - f)) / Math.LN10);
      }),
    );
  }, [p, b, seed, fStar]);

  const medians = sims.map((paths) => {
    const ends = paths.map((x) => x[BETS - 1]).sort((a, c) => a - c);
    return ends[Math.floor(PATHS / 2)];
  });

  // growth-rate curve
  const fmax = Math.min(0.99, Math.max(fStar * 3, 0.2));
  const fs = Array.from({ length: 200 }, (_, i) => (i / 199) * fmax);
  const gs = fs.map(g);
  const gmax = Math.max(g(fStar), 0.001), gmin = Math.max(Math.min(...gs), -gmax * 3);
  const gx = (f: number) => 40 + (f / fmax) * 220;
  const gy = (v: number) => 250 - ((Math.max(v, gmin) - gmin) / (gmax - gmin)) * 210;

  const lmin = -4, lmax = 4;
  const wx = (t: number) => 320 + (t / BETS) * 270;
  const wy = (v: number) => 250 - ((Math.min(Math.max(v, lmin), lmax) - lmin) / (lmax - lmin)) * 230;

  return (
    <VizLayout
      stage={
        <svg viewBox="0 0 620 290" role="img" aria-label="Kelly growth-rate curve and simulated wealth paths">
          <text className="svg-label" x={40} y={22}>Expected log-growth per bet, g(f)</text>
          <line x1={40} x2={260} y1={gy(0)} y2={gy(0)} stroke={C.ruleStrong} />
          <line x1={40} x2={40} y1={30} y2={250} stroke={C.ruleStrong} />
          <path d={linePath(fs.map((f, i) => [gx(f), gy(gs[i])]))} fill="none" stroke={C.ink} strokeWidth={2} />
          {fracs.map((fr) => (
            <g key={fr.label}>
              <line x1={gx(fr.f)} x2={gx(fr.f)} y1={gy(g(fr.f))} y2={gy(0)} stroke={fr.color} strokeDasharray="3 3" />
              <circle cx={gx(fr.f)} cy={gy(g(fr.f))} r={4} fill={fr.color} />
            </g>
          ))}
          <text className="svg-label-mono" x={260} y={gy(0) + 14} textAnchor="end">f → {fmax.toFixed(2)}</text>
          <text className="svg-label-mono" x={gx(fStar)} y={gy(g(fStar)) - 9} textAnchor="middle" style={{ fill: 'var(--green)' }}>f* = {fStar.toFixed(3)}</text>

          <text className="svg-label" x={320} y={22}>log₁₀ wealth over {BETS} bets ({PATHS} paths each)</text>
          <line x1={320} x2={590} y1={wy(0)} y2={wy(0)} stroke={C.ruleStrong} strokeDasharray="2 3" />
          {[-4, -2, 0, 2, 4].map((v) => (
            <text key={v} className="svg-label-mono" x={316} y={wy(v)} dy="0.32em" textAnchor="end">{v === 0 ? '1×' : `1e${v}`}</text>
          ))}
          {sims.map((paths, k) =>
            paths.map((path, j) => (
              <path key={`${k}-${j}`} d={linePath(path.filter((_, t) => t % 4 === 0).map((v, t) => [wx(t * 4), wy(v)]))} fill="none" stroke={fracs[k].color} strokeWidth={0.8} opacity={0.22} />
            )),
          )}
          {fracs.map((fr, k) => (
            <text key={fr.label} className="svg-label-mono" x={596} y={wy(medians[k])} dy="0.32em" style={{ fill: fr.color }}>{fr.label}</text>
          ))}
        </svg>
      }
      controls={
        <>
          <Slider label="Win probability p" value={p} min={0.3} max={0.9} step={0.01} onChange={setP} />
          <Slider label="Net odds b (win b per 1 staked)" value={b} min={0.2} max={4} step={0.05} onChange={setB} />
          <button className="btn btn-sm" onClick={() => setSeed(seed + 1)}>New outcome sequences</button>
          <Readouts>
            <Readout label="Edge p·b − (1−p)" value={(p * b - (1 - p)).toFixed(3)} />
            <Readout label="Kelly fraction f*" value={fStar.toFixed(3)} hl />
            <Readout label="Growth at f*" value={`${(Math.expm1(g(fStar)) * 100).toFixed(2)}% / bet`} />
            {fracs.map((fr, k) => (
              <Readout key={fr.label} label={`Median final, ${fr.label}`} value={`${(10 ** medians[k]).toPrecision(3)}×`} />
            ))}
          </Readouts>
          <Note>All three strategies face identical coin flips. Betting twice Kelly has (to second order) zero growth rate — the median gambler goes nowhere, even with a genuine edge, and anything beyond that shrinks wealth. Half Kelly keeps ~¾ of the growth with far smaller swings, which is why practitioners use fractional Kelly.</Note>
        </>
      }
    />
  );
}
