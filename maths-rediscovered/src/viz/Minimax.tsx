import { useState } from 'react';
import { C, linePath, Note, Readout, Readouts, Segmented, Slider, VizLayout } from './kit';

type Preset = 'penalty' | 'pennies' | 'saddle';
const PRESETS: Record<Preset, { label: string; rows: [string, string]; cols: [string, string]; m: [number, number, number, number] }> = {
  penalty: { label: 'Penalty kick', rows: ['Shoot left', 'Shoot right'], cols: ['Dive left', 'Dive right'], m: [0.58, 0.95, 0.93, 0.7] },
  pennies: { label: 'Matching pennies', rows: ['Heads', 'Tails'], cols: ['Heads', 'Tails'], m: [1, -1, -1, 1] },
  saddle: { label: 'Saddle point', rows: ['Aggressive', 'Solid'], cols: ['Attack', 'Defend'], m: [0.3, 0.6, 0.5, 0.55] },
};

/** Value of a 2×2 zero-sum game for the row (maximising) player. */
function solve([a, b, c, d]: number[]) {
  // payoff if row plays R1 with prob p: vs C1 → pa + (1−p)c, vs C2 → pb + (1−p)d
  const lower = (p: number) => Math.min(p * a + (1 - p) * c, p * b + (1 - p) * d);
  let best = { p: 0, v: -Infinity };
  for (let i = 0; i <= 2000; i++) {
    const p = i / 2000;
    const v = lower(p);
    if (v > best.v + 1e-12) best = { p, v };
  }
  const upper = (q: number) => Math.max(q * a + (1 - q) * b, q * c + (1 - q) * d);
  let bestQ = { q: 0, v: Infinity };
  for (let i = 0; i <= 2000; i++) {
    const q = i / 2000;
    const v = upper(q);
    if (v < bestQ.v - 1e-12) bestQ = { q, v };
  }
  const pureMaximin = Math.max(Math.min(a, b), Math.min(c, d));
  const pureMinimax = Math.min(Math.max(a, c), Math.max(b, d));
  return { p: best.p, q: bestQ.q, maximin: best.v, minimax: bestQ.v, pureMaximin, pureMinimax, lower };
}

export default function Minimax() {
  const [preset, setPreset] = useState<Preset>('penalty');
  const [m, setM] = useState<[number, number, number, number]>(PRESETS.penalty.m);
  const P = PRESETS[preset];
  const s = solve(m);
  const lo = Math.min(...m), hi = Math.max(...m);
  const pad = (hi - lo) * 0.12 || 0.1;
  const sx = (p: number) => 50 + p * 330;
  const sy = (v: number) => 260 - ((v - (lo - pad)) / (hi - lo + 2 * pad)) * 230;
  const ps = Array.from({ length: 101 }, (_, i) => i / 100);

  return (
    <VizLayout
      stage={
        <svg viewBox="0 0 620 300" role="img" aria-label="Row player's expected payoff as a function of their mixed strategy">
          <line x1={50} x2={380} y1={260} y2={260} stroke={C.ruleStrong} />
          <line x1={50} x2={50} y1={20} y2={260} stroke={C.ruleStrong} />
          <path d={linePath(ps.map((p) => [sx(p), sy(p * m[0] + (1 - p) * m[2])]))} stroke={C.blue} strokeWidth={1.6} fill="none" />
          <path d={linePath(ps.map((p) => [sx(p), sy(p * m[1] + (1 - p) * m[3])]))} stroke={C.green} strokeWidth={1.6} fill="none" />
          <path d={linePath(ps.map((p) => [sx(p), sy(s.lower(p))]))} stroke={C.accent} strokeWidth={3} fill="none" />
          <circle cx={sx(s.p)} cy={sy(s.maximin)} r={5} fill={C.accent} />
          <line x1={sx(s.p)} x2={sx(s.p)} y1={sy(s.maximin)} y2={260} stroke={C.accent} strokeDasharray="3 3" />
          <text className="svg-label-mono" x={sx(s.p)} y={276} textAnchor="middle" style={{ fill: 'var(--accent)' }}>p* = {s.p.toFixed(3)}</text>
          <text className="svg-label-mono" x={56} y={292}>probability of “{P.rows[0]}” →</text>
          <text className="svg-label" x={sx(0.02)} y={sy(m[2]) - 6} style={{ fill: 'var(--blue)' }}>if they play “{P.cols[0]}”</text>
          <text className="svg-label" x={sx(0.02)} y={sy(m[3]) + 14} style={{ fill: 'var(--green)' }}>if they play “{P.cols[1]}”</text>

          <g transform="translate(410,40)">
            <text className="svg-label">Payoff to row player</text>
            {[0, 1].map((r) =>
              [0, 1].map((c) => (
                <g key={`${r}${c}`} transform={`translate(${70 + c * 64},${18 + r * 40})`}>
                  <rect width={60} height={36} fill={C.card} stroke={C.ruleStrong} />
                  <text className="svg-label-mono" x={30} y={18} dy="0.32em" textAnchor="middle" style={{ fontSize: 12 }}>{m[r * 2 + c].toFixed(2)}</text>
                </g>
              )),
            )}
            {P.rows.map((r, i) => (
              <text key={r} className="svg-label" x={64} y={40 + i * 40} textAnchor="end" style={{ fontSize: 10.5 }}>{r}</text>
            ))}
            {P.cols.map((c, i) => (
              <text key={c} className="svg-label" x={100 + i * 64} y={112} textAnchor="middle" style={{ fontSize: 10.5 }}>{c}</text>
            ))}
            <text className="svg-label" y={150}>Opponent's optimal mix</text>
            <text className="svg-label-mono" y={168}>q* = {s.q.toFixed(3)} on “{P.cols[0]}”</text>
            <text className="svg-label" y={196}>Pure strategies only:</text>
            <text className="svg-label-mono" y={214}>max min = {s.pureMaximin.toFixed(3)}</text>
            <text className="svg-label-mono" y={230}>min max = {s.pureMinimax.toFixed(3)}</text>
          </g>
        </svg>
      }
      controls={
        <>
          <Segmented
            label="Game"
            value={preset}
            options={(Object.keys(PRESETS) as Preset[]).map((k) => ({ value: k, label: PRESETS[k].label }))}
            onChange={(k) => { setPreset(k); setM(PRESETS[k].m); }}
          />
          {(['a (R1,C1)', 'b (R1,C2)', 'c (R2,C1)', 'd (R2,C2)'] as const).map((lab, i) => (
            <Slider key={lab} label={`Payoff ${lab}`} value={m[i]} min={-1} max={1} step={0.01} onChange={(v) => setM(m.map((x, j) => (j === i ? v : x)) as typeof m)} />
          ))}
          <Readouts>
            <Readout label="max_p min_q (row guarantees)" value={s.maximin.toFixed(4)} hl />
            <Readout label="min_q max_p (column concedes)" value={s.minimax.toFixed(4)} hl />
          </Readouts>
          <Note>With pure strategies the two sides can disagree (a gap). Allow mixing and the gap closes: the red lower envelope peaks exactly at the value the opponent can hold you to. That equality is von Neumann's theorem.</Note>
        </>
      }
    />
  );
}
