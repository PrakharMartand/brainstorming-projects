import { useState } from 'react';
import { C, linePath, Note, Readout, Readouts, Slider, VizLayout } from './kit';

interface Params { w1: number; b1: number; w2: number; b2: number }
const INIT: Params = { w1: 0.6, b1: -0.2, w2: -0.9, b2: 0.3 };

function forward(p: Params, x: number, y: number) {
  const z1 = p.w1 * x + p.b1;
  const h = Math.tanh(z1);
  const z2 = p.w2 * h + p.b2;
  const L = 0.5 * (z2 - y) ** 2;
  return { z1, h, z2, L };
}

/** Reverse-mode: each node multiplies the upstream gradient by its local derivative. */
function backward(p: Params, x: number, y: number) {
  const f = forward(p, x, y);
  const dz2 = f.z2 - y; // dL/dz2
  const dw2 = dz2 * f.h;
  const db2 = dz2;
  const dh = dz2 * p.w2;
  const dz1 = dh * (1 - f.h * f.h); // tanh' = 1 − tanh²
  const dw1 = dz1 * x;
  const db1 = dz1;
  return { f, grads: { dz2, dw2, db2, dh, dz1, dw1, db1 } };
}

const n3 = (v: number) => (v >= 0 ? ' ' : '') + v.toFixed(3);

export default function Backprop() {
  const [x, setX] = useState(1.5);
  const [y, setY] = useState(0.8);
  const [p, setP] = useState<Params>(INIT);
  const [lr, setLr] = useState(0.3);
  const [hist, setHist] = useState<number[]>([forward(INIT, 1.5, 0.8).L]);

  const { f, grads: g } = backward(p, x, y);
  const eps = 1e-5;
  const numeric = (forward({ ...p, w1: p.w1 + eps }, x, y).L - forward({ ...p, w1: p.w1 - eps }, x, y).L) / (2 * eps);

  const step = (times = 1) => {
    let cur = p;
    const h = [...hist];
    for (let i = 0; i < times; i++) {
      const { grads } = backward(cur, x, y);
      cur = { w1: cur.w1 - lr * grads.dw1, b1: cur.b1 - lr * grads.db1, w2: cur.w2 - lr * grads.dw2, b2: cur.b2 - lr * grads.db2 };
      h.push(forward(cur, x, y).L);
    }
    setP(cur);
    setHist(h.slice(-80));
  };
  const reset = () => {
    setP(INIT);
    setHist([forward(INIT, x, y).L]);
  };

  const nodes = [
    { id: 'x', label: 'x', fwd: x, bwd: null as number | null, cx: 50, cy: 120 },
    { id: 'z1', label: 'z₁ = w₁x + b₁', fwd: f.z1, bwd: g.dz1, cx: 180, cy: 120 },
    { id: 'h', label: 'h = tanh z₁', fwd: f.h, bwd: g.dh, cx: 310, cy: 120 },
    { id: 'z2', label: 'ŷ = w₂h + b₂', fwd: f.z2, bwd: g.dz2, cx: 440, cy: 120 },
    { id: 'L', label: 'L = ½(ŷ − y)²', fwd: f.L, bwd: 1, cx: 560, cy: 120 },
  ];
  const params = [
    { label: 'w₁', v: p.w1, d: g.dw1, cx: 150, cy: 34, to: 1 },
    { label: 'b₁', v: p.b1, d: g.db1, cx: 215, cy: 34, to: 1 },
    { label: 'w₂', v: p.w2, d: g.dw2, cx: 410, cy: 34, to: 3 },
    { label: 'b₂', v: p.b2, d: g.db2, cx: 475, cy: 34, to: 3 },
  ];

  const maxL = Math.max(...hist, 1e-6);
  const sx = (i: number) => 60 + (i / Math.max(hist.length - 1, 1)) * 500;
  const sy = (v: number) => 330 - (v / maxL) * 70;

  return (
    <VizLayout
      stage={
        <svg viewBox="0 0 620 350" role="img" aria-label="Computational graph with forward values and backward gradients">
          <defs>
            <marker id="bp-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill="var(--muted)" />
            </marker>
          </defs>
          {nodes.slice(0, -1).map((nd, i) => (
            <line key={nd.id} x1={nd.cx + 38} x2={nodes[i + 1].cx - 42} y1={nd.cy} y2={nd.cy} stroke={C.muted} markerEnd="url(#bp-arr)" />
          ))}
          {params.map((q) => (
            <line key={q.label} x1={q.cx} y1={q.cy + 16} x2={nodes[q.to].cx + (q.cx < nodes[q.to].cx ? -18 : 18)} y2={nodes[q.to].cy - 28} stroke={C.ruleStrong} />
          ))}
          {nodes.map((nd) => (
            <g key={nd.id} transform={`translate(${nd.cx},${nd.cy})`}>
              <rect x={-42} y={-28} width={84} height={56} rx={6} fill={C.card} stroke={C.ink} />
              <text className="svg-label" textAnchor="middle" y={-36} style={{ fontSize: 10.5 }}>{nd.label}</text>
              <text className="svg-label-mono" textAnchor="middle" y={-6} style={{ fill: 'var(--blue)' }}>{n3(nd.fwd)}</text>
              <text className="svg-label-mono" textAnchor="middle" y={14} style={{ fill: 'var(--accent)' }}>
                {nd.bwd === null ? '—' : n3(nd.bwd)}
              </text>
            </g>
          ))}
          {params.map((q) => (
            <g key={q.label} transform={`translate(${q.cx},${q.cy})`}>
              <rect x={-28} y={-16} width={56} height={32} rx={16} fill={C.paper2} stroke={C.ruleStrong} />
              <text className="svg-label-mono" textAnchor="middle" y={-2}>{q.label}={q.v.toFixed(2)}</text>
              <text className="svg-label-mono" textAnchor="middle" y={10} style={{ fill: 'var(--accent)', fontSize: 9.5 }}>∂L={q.d.toFixed(3)}</text>
            </g>
          ))}
          <text className="svg-label-mono" x={30} y={200} style={{ fill: 'var(--blue)' }}>■ forward value</text>
          <text className="svg-label-mono" x={150} y={200} style={{ fill: 'var(--accent)' }}>■ ∂L/∂(node), flowing right → left</text>
          <text className="svg-label" x={60} y={250}>Loss over gradient steps</text>
          <line x1={60} x2={560} y1={330} y2={330} stroke={C.ruleStrong} />
          <path d={linePath(hist.map((v, i) => [sx(i), sy(v)]))} fill="none" stroke={C.accent} strokeWidth={2} />
          <text className="svg-label-mono" x={566} y={sy(hist[hist.length - 1])} dy="0.32em">{hist[hist.length - 1].toExponential(2)}</text>
        </svg>
      }
      controls={
        <>
          <Slider label="Input x" value={x} min={-2} max={2} step={0.05} onChange={setX} />
          <Slider label="Target y" value={y} min={-1} max={1} step={0.05} onChange={setY} />
          <Slider label="Learning rate η" value={lr} min={0.01} max={1.5} step={0.01} onChange={setLr} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-primary btn-sm" onClick={() => step(1)}>One step</button>
            <button className="btn btn-sm" onClick={() => step(10)}>×10</button>
            <button className="btn btn-ghost btn-sm" onClick={reset}>Reset</button>
          </div>
          <Readouts>
            <Readout label="Loss L" value={f.L.toExponential(3)} hl />
            <Readout label="∂L/∂w₁ (backprop)" value={g.dw1.toFixed(6)} />
            <Readout label="∂L/∂w₁ (finite diff.)" value={numeric.toFixed(6)} />
          </Readouts>
          <Note>The two derivative estimates agree to ~6 digits: the chain rule is exact. Backprop needs one backward pass for all parameters; finite differences would need two forward passes per parameter.</Note>
        </>
      }
    />
  );
}
