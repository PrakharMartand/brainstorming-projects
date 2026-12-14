import { useMemo, useState } from 'react';
import { C, linePath, Note, Readout, Readouts, Slider, VizLayout } from './kit';

const R = 5, K = 5;
const GOAL = 4, PIT = 9; // (0,4) and (1,4)
const WALLS = new Set([6, 11, 18]);
const ACTIONS: [number, number, string][] = [[-1, 0, '↑'], [0, 1, '→'], [1, 0, '↓'], [0, -1, '←']];
const MAXK = 60;

function move(s: number, a: number): number {
  const r = Math.floor(s / K) + ACTIONS[a][0];
  const c = (s % K) + ACTIONS[a][1];
  if (r < 0 || r >= R || c < 0 || c >= K) return s;
  const n = r * K + c;
  return WALLS.has(n) ? s : n;
}

/** Q(s,a) under slip probability: intended move w.p. 1−slip, each perpendicular w.p. slip/2. */
function q(V: number[], s: number, a: number, gamma: number, slip: number, stepR: number) {
  const outs: [number, number][] = [[a, 1 - slip], [(a + 1) % 4, slip / 2], [(a + 3) % 4, slip / 2]];
  return outs.reduce((acc, [b, p]) => acc + p * (stepR + gamma * V[move(s, b)]), 0);
}

export default function Bellman() {
  const [gamma, setGamma] = useState(0.9);
  const [slip, setSlip] = useState(0.2);
  const [k, setK] = useState(8);
  const stepR = -0.04;

  const { Vs, diffs } = useMemo(() => {
    let V = new Array(R * K).fill(0);
    const Vs = [V];
    const diffs: number[] = [];
    for (let it = 0; it < MAXK; it++) {
      const nV = V.map((_, s) => {
        if (s === GOAL) return 1;
        if (s === PIT) return -1;
        if (WALLS.has(s)) return 0;
        return Math.max(...ACTIONS.map((_a, a) => q(V, s, a, gamma, slip, stepR)));
      });
      diffs.push(Math.max(...nV.map((v, i) => Math.abs(v - V[i]))));
      V = nV;
      Vs.push(V);
    }
    return { Vs, diffs };
  }, [gamma, slip]);

  const V = Vs[k];
  const policy = V.map((_, s) => {
    if (s === GOAL || s === PIT || WALLS.has(s)) return -1;
    const qs = ACTIONS.map((_a, a) => q(V, s, a, gamma, slip, stepR));
    return qs.indexOf(Math.max(...qs));
  });

  const cell = 58;
  const color = (v: number) => (v >= 0 ? `color-mix(in srgb, var(--blue) ${Math.round(Math.min(1, v) * 80)}%, var(--card))` : `color-mix(in srgb, var(--accent) ${Math.round(Math.min(1, -v) * 80)}%, var(--card))`);
  const gx = (i: number) => 330 + (i / MAXK) * 260;
  const gy = (v: number) => 260 - ((Math.log10(Math.max(v, 1e-10)) + 10) / 10.3) * 230;

  return (
    <VizLayout
      stage={
        <svg viewBox="0 0 600 300" role="img" aria-label="Gridworld value function after k iterations and convergence plot">
          {V.map((v, s) => {
            const x = (s % K) * cell + 6, y = Math.floor(s / K) * cell + 6;
            if (WALLS.has(s)) return <rect key={s} x={x} y={y} width={cell - 2} height={cell - 2} fill="var(--rule-strong)" />;
            return (
              <g key={s}>
                <rect x={x} y={y} width={cell - 2} height={cell - 2} style={{ fill: color(v) }} stroke={C.rule} />
                <text className="svg-label-mono" x={x + cell / 2 - 1} y={y + 15} textAnchor="middle" style={{ fontSize: 9.5 }}>
                  {s === GOAL ? 'GOAL' : s === PIT ? 'PIT' : v.toFixed(2)}
                </text>
                {policy[s] >= 0 && (
                  <text x={x + cell / 2 - 1} y={y + 38} textAnchor="middle" style={{ fontSize: 18, fill: 'var(--ink)' }}>{ACTIONS[policy[s]][2]}</text>
                )}
              </g>
            );
          })}
          <text className="svg-label" x={330} y={18}>‖Vₖ₊₁ − Vₖ‖∞ (log)</text>
          <line x1={330} x2={590} y1={260} y2={260} stroke={C.ruleStrong} />
          <line x1={330} x2={330} y1={24} y2={260} stroke={C.ruleStrong} />
          <path d={linePath(diffs.map((d, i) => [gx(i), gy(d)]))} fill="none" stroke={C.accent} strokeWidth={2} />
          <path d={linePath(diffs.map((_, i) => [gx(i), gy(diffs[0] * gamma ** i)]))} fill="none" stroke={C.blue} strokeDasharray="4 3" />
          <circle cx={gx(Math.min(k, MAXK - 1))} cy={gy(diffs[Math.min(k, MAXK - 1)])} r={4} fill={C.ink} />
          <text className="svg-label-mono" x={gx(MAXK * 0.45)} y={gy(diffs[0] * gamma ** (MAXK * 0.45)) - 8} style={{ fill: 'var(--blue)' }}>γᵏ · ‖V₁ − V₀‖</text>
          <text className="svg-label-mono" x={590} y={276} textAnchor="end">k = {MAXK}</text>
          <text className="svg-label-mono svg-muted" x={6} y={298}>reward −0.04 per step · arrows = greedy policy</text>
        </svg>
      }
      controls={
        <>
          <Slider label="Iterations k" value={k} min={0} max={MAXK} step={1} onChange={setK} />
          <Slider label="Discount γ" value={gamma} min={0.5} max={0.99} step={0.01} onChange={setGamma} />
          <Slider label="Slip probability" value={slip} min={0} max={0.5} step={0.01} onChange={setSlip} />
          <Readouts>
            <Readout label="Update size at k" value={(diffs[Math.min(k, MAXK - 1)] ?? 0).toExponential(2)} hl />
            <Readout label="Contraction factor γ" value={gamma.toFixed(2)} />
            <Readout label="Steps to 1e−6 (bound)" value={Math.ceil(Math.log(1e-6) / Math.log(gamma))} />
          </Readouts>
          <Note>The Bellman operator is a γ-contraction, so by Banach's fixed-point theorem value iteration converges from any start, at least as fast as the dashed γᵏ line. Raise the slip probability and watch the policy learn to steer away from the pit.</Note>
        </>
      }
    />
  );
}
