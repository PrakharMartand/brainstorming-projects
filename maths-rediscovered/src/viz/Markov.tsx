import { useMemo, useState } from 'react';
import { C, linePath, Note, Readout, Readouts, Slider, VizLayout } from './kit';

const NODES = [
  { id: 'A', x: 110, y: 70 },
  { id: 'B', x: 290, y: 50 },
  { id: 'C', x: 330, y: 200 },
  { id: 'D', x: 150, y: 230 },
  { id: 'E', x: 40, y: 160 },
  { id: 'F', x: 230, y: 135 },
];
const LINKS: [number, number][] = [
  [0, 1], [0, 5], [1, 2], [1, 5], [2, 3], [2, 5], [3, 4], [3, 0], [4, 0], [5, 2], [5, 3], [1, 0],
];

function transition(damping: number): number[][] {
  const n = NODES.length;
  const out = NODES.map((_, i) => LINKS.filter(([a]) => a === i).map(([, b]) => b));
  return NODES.map((_, i) =>
    NODES.map((__, j) => (1 - damping) / n + damping * (out[i].length ? (out[i].includes(j) ? 1 / out[i].length : 0) : 1 / n)),
  );
}

const stepDist = (P: number[][], v: number[]) => v.map((_, j) => v.reduce((s, vi, i) => s + vi * P[i][j], 0));
const tv = (a: number[], b: number[]) => 0.5 * a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0);

export default function Markov() {
  const [damping, setDamping] = useState(0.85);
  const [iters, setIters] = useState(3);
  const [start, setStart] = useState(4);

  const P = useMemo(() => transition(damping), [damping]);
  const { history, pi } = useMemo(() => {
    let pi = NODES.map(() => 1 / NODES.length);
    for (let k = 0; k < 500; k++) pi = stepDist(P, pi);
    let v: number[] = NODES.map((_, i) => (i === start ? 1 : 0));
    const history = [v];
    for (let k = 0; k < 40; k++) history.push((v = stepDist(P, v)));
    return { history, pi };
  }, [P, start]);

  const cur = history[iters];
  const errs = history.map((h) => Math.max(tv(h, pi), 1e-12));

  return (
    <VizLayout
      stage={
        <svg viewBox="0 0 620 300" role="img" aria-label="Random surfer distribution converging to the stationary distribution">
          <defs>
            <marker id="mk-arr" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="var(--muted)" />
            </marker>
          </defs>
          {LINKS.map(([a, b]) => {
            const A = NODES[a], B = NODES[b];
            const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
            const rB = 12 + 40 * Math.sqrt(cur[b]);
            const nx = -dy / d, ny = dx / d;
            return (
              <path key={`${a}-${b}`} d={`M${A.x},${A.y} Q${(A.x + B.x) / 2 + nx * 14},${(A.y + B.y) / 2 + ny * 14} ${B.x - (dx / d) * (rB + 2)},${B.y - (dy / d) * (rB + 2)}`} fill="none" stroke={C.ruleStrong} markerEnd="url(#mk-arr)" />
            );
          })}
          {NODES.map((nd, i) => (
            <g key={nd.id} transform={`translate(${nd.x},${nd.y})`} style={{ cursor: 'pointer' }} onClick={() => { setStart(i); setIters(0); }}>
              <circle r={12 + 40 * Math.sqrt(cur[i])} fill={C.accent} opacity={0.18 + 0.7 * cur[i]} stroke={i === start ? C.ink : 'none'} strokeWidth={1.5} />
              <text className="svg-label-mono" textAnchor="middle" dy="0.32em" style={{ fontSize: 12, fontWeight: 600 }}>{nd.id}</text>
              <text className="svg-label-mono" textAnchor="middle" y={22 + 40 * Math.sqrt(cur[i])}>{(cur[i] * 100).toFixed(1)}%</text>
            </g>
          ))}
          <g transform="translate(420,20)">
            <text className="svg-label">Stationary π (PageRank)</text>
            {pi.map((v, i) => (
              <g key={i} transform={`translate(0,${16 + i * 20})`}>
                <text className="svg-label-mono" y={10}>{NODES[i].id}</text>
                <rect x={16} width={150} height={12} fill={C.paper2} />
                <rect x={16} width={150 * v * 2.2} height={12} fill={C.blue} />
                <rect x={16 + 150 * cur[i] * 2.2 - 1} y={-2} width={2} height={16} fill={C.accent} />
                <text className="svg-label-mono" x={172} y={10}>{(v * 100).toFixed(1)}</text>
              </g>
            ))}
            <text className="svg-label" y={160}>total-variation distance to π (log scale)</text>
            <line x1={0} x2={180} y1={260} y2={260} stroke={C.ruleStrong} />
            <path d={linePath(errs.map((e, k) => [(k / 40) * 180, 260 - ((Math.log10(e) + 12) / 12) * 90]))} fill="none" stroke={C.accent} strokeWidth={1.8} />
            <circle cx={(iters / 40) * 180} cy={260 - ((Math.log10(errs[iters]) + 12) / 12) * 90} r={3.5} fill={C.ink} />
          </g>
          <text className="svg-label-mono svg-muted" x={10} y={292}>click a node to start the walker there</text>
        </svg>
      }
      controls={
        <>
          <Slider label="Steps k" value={iters} min={0} max={40} step={1} onChange={setIters} />
          <Slider label="Damping α" value={damping} min={0.05} max={0.99} step={0.01} onChange={setDamping} />
          <Readouts>
            <Readout label="Distance to π" value={errs[iters].toExponential(2)} hl />
            <Readout label="Top-ranked page" value={NODES[pi.indexOf(Math.max(...pi))].id} />
            <Readout label="Rate bound |λ₂| ≤ α" value={damping.toFixed(2)} />
          </Readouts>
          <Note>Wherever the walker starts, its distribution converges to the same π — the Perron–Frobenius eigenvector. Teleporting with probability 1 − α makes the chain strictly positive, which guarantees uniqueness and geometric convergence.</Note>
        </>
      }
    />
  );
}
