import { useMemo, useState } from 'react';
import { C, linePath, Note, Readout, Readouts, Slider, VizLayout } from './kit';

const rot = ([x, y]: number[], a: number) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1];

/**
 * RoPE rotates each 2-D slice of q and k by an angle proportional to position.
 * ⟨R(mθ)q, R(nθ)k⟩ = ⟨q, R((n−m)θ)k⟩ — the score sees only the offset n − m.
 */
export default function Rope() {
  const [m, setM] = useState(3);
  const [n, setN] = useState(7);
  const [shift, setShift] = useState(0);
  const [theta, setTheta] = useState(0.35);
  const [logBase, setLogBase] = useState(4); // base = 10^logBase

  const q = [1.1, 0.35];
  const k = [0.8, -0.55];
  const qm = rot(q, (m + shift) * theta);
  const kn = rot(k, (n + shift) * theta);
  const score = dot(qm, kn);
  const scoreRef = dot(q, rot(k, (n - m) * theta));

  const d = 128;
  const base = 10 ** logBase;
  const decay = useMemo(() => {
    const thetas = Array.from({ length: d / 2 }, (_, i) => base ** (-(2 * i) / d));
    return Array.from({ length: 401 }, (_, j) => {
      const delta = j * 40; // up to 16k tokens
      return [delta, thetas.reduce((s, t) => s + Math.cos(delta * t), 0) / (d / 2)] as [number, number];
    });
  }, [base]);

  const cx = 150, cy = 150, R = 100;
  const toXY = (v: number[]) => [cx + v[0] * R, cy - v[1] * R];
  const [qx, qy] = toXY(qm);
  const [kx, ky] = toXY(kn);
  const dx = (x: number) => 330 + (x / 16000) * 260;
  const dy = (v: number) => 150 - v * 110;

  return (
    <VizLayout
      stage={
        <svg viewBox="0 0 620 300" role="img" aria-label="Rotary position embedding of a query and key">
          <defs>
            <marker id="rp-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
            </marker>
          </defs>
          <circle cx={cx} cy={cy} r={R} fill="none" stroke={C.rule} />
          <line x1={cx - R - 10} x2={cx + R + 10} y1={cy} y2={cy} stroke={C.rule} />
          <line x1={cx} x2={cx} y1={cy - R - 10} y2={cy + R + 10} stroke={C.rule} />
          <line x1={cx} y1={cy} x2={qx} y2={qy} stroke={C.accent} strokeWidth={2.4} markerEnd="url(#rp-a)" />
          <line x1={cx} y1={cy} x2={kx} y2={ky} stroke={C.blue} strokeWidth={2.4} markerEnd="url(#rp-a)" />
          <text className="svg-label-mono" x={qx + 6} y={qy} style={{ fill: 'var(--accent)' }}>q at pos {m + shift}</text>
          <text className="svg-label-mono" x={kx + 6} y={ky + 12} style={{ fill: 'var(--blue)' }}>k at pos {n + shift}</text>
          <text className="svg-label" x={20} y={285}>one 2-D slice of the head dimension</text>

          <text className="svg-label" x={330} y={20}>Mean score vs distance |m − n|, d = {d}, base = {base >= 1e5 ? base.toExponential(0) : Math.round(base).toLocaleString()}</text>
          <line x1={330} x2={590} y1={dy(0)} y2={dy(0)} stroke={C.ruleStrong} />
          <line x1={330} x2={330} y1={30} y2={270} stroke={C.ruleStrong} />
          <path d={linePath(decay.map(([x, v]) => [dx(x), dy(v)]))} fill="none" stroke={C.ink} strokeWidth={1.4} />
          {[0, 4000, 8000, 12000, 16000].map((v) => (
            <text key={v} className="svg-label-mono" x={dx(v)} y={dy(0) + 14} textAnchor="middle">{v / 1000}k</text>
          ))}
          <text className="svg-label-mono" x={326} y={dy(1)} dy="0.32em" textAnchor="end">1</text>
        </svg>
      }
      controls={
        <>
          <Slider label="Query position m" value={m} min={0} max={20} step={1} onChange={setM} />
          <Slider label="Key position n" value={n} min={0} max={20} step={1} onChange={setN} />
          <Slider label="Shift both by s" value={shift} min={0} max={40} step={1} onChange={setShift} />
          <Slider label="Frequency θ (this slice)" value={theta} min={0.02} max={1} step={0.01} onChange={setTheta} />
          <Slider label="RoPE base (log₁₀)" value={logBase} min={2} max={6} step={0.1} onChange={setLogBase} format={(v) => (10 ** v).toExponential(1)} />
          <Readouts>
            <Readout label="⟨R(m+s)q, R(n+s)k⟩" value={score.toFixed(5)} hl />
            <Readout label="⟨q, R(n−m)k⟩" value={scoreRef.toFixed(5)} hl />
            <Readout label="Relative offset n − m" value={n - m} />
          </Readouts>
          <Note>Slide “shift both”: the vectors swing round the circle but the highlighted score never changes — attention depends only on relative position. Raising the base slows the low-frequency rotations, which is how Llama-style models extend context length.</Note>
        </>
      }
    />
  );
}
