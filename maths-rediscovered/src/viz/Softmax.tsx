import { useMemo, useRef, useState } from 'react';
import { mulberry32 } from '../lib/rng';
import { C, Note, Readout, Readouts, Slider, VizLayout } from './kit';

const TOKENS = [
  { t: ' mat', z: 6.1 },
  { t: ' floor', z: 5.2 },
  { t: ' sofa', z: 4.6 },
  { t: ' couch', z: 4.3 },
  { t: ' bed', z: 3.9 },
  { t: ' windowsill', z: 3.2 },
  { t: ' keyboard', z: 2.6 },
  { t: ' roof', z: 2.1 },
  { t: ' moon', z: 0.4 },
  { t: ' theorem', z: -0.8 },
];

function softmax(z: number[], T: number) {
  const s = z.map((v) => v / T);
  const m = Math.max(...s);
  const e = s.map((v) => Math.exp(v - m)); // subtract max for numerical stability
  const Z = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / Z);
}

export default function Softmax() {
  const [T, setT] = useState(1);
  const [topP, setTopP] = useState(1);
  const [samples, setSamples] = useState<string[]>([]);
  const rng = useRef(mulberry32(7));

  const probs = useMemo(() => softmax(TOKENS.map((x) => x.z), T), [T]);

  // nucleus (top-p): keep the smallest prefix of sorted tokens whose mass ≥ p
  const kept = useMemo(() => {
    const order = probs.map((p, i) => [p, i] as const).sort((a, b) => b[0] - a[0]);
    const keep = new Set<number>();
    let mass = 0;
    for (const [p, i] of order) {
      keep.add(i);
      mass += p;
      if (mass >= topP - 1e-12) break;
    }
    return keep;
  }, [probs, topP]);

  const final = useMemo(() => {
    const masked = probs.map((p, i) => (kept.has(i) ? p : 0));
    const Z = masked.reduce((a, b) => a + b, 0);
    return masked.map((p) => p / Z);
  }, [probs, kept]);

  const H = -final.reduce((s, p) => s + (p > 0 ? p * Math.log2(p) : 0), 0);

  const sample = () => {
    const out: string[] = [];
    for (let n = 0; n < 24; n++) {
      let u = rng.current();
      let i = 0;
      while (i < final.length - 1 && u > final[i]) u -= final[i++];
      out.push(TOKENS[i].t.trim());
    }
    setSamples(out);
  };

  const W = 600, rowH = 25, x0 = 120, barW = 400;
  return (
    <VizLayout
      stage={
        <div>
          <p style={{ fontFamily: 'var(--serif)', fontSize: 17, margin: '0 0 12px' }}>
            “The cat sat on the <span style={{ borderBottom: '2px solid var(--accent)' }}>▁▁▁</span>”
          </p>
          <svg viewBox={`0 0 ${W} ${TOKENS.length * rowH + 14}`} role="img" aria-label="Next-token probabilities after temperature and top-p">
            {TOKENS.map((tok, i) => {
              const yy = i * rowH + 4;
              return (
                <g key={tok.t} transform={`translate(0,${yy})`} opacity={kept.has(i) ? 1 : 0.35}>
                  <text className="svg-label-mono" x={x0 - 10} y={rowH / 2} dy="0.32em" textAnchor="end">“{tok.t}”</text>
                  <rect x={x0} y={3} width={barW} height={rowH - 8} fill={C.paper2} />
                  <rect x={x0} y={3} width={barW * probs[i]} height={rowH - 8} fill={C.blue} opacity={0.35} />
                  <rect x={x0} y={3} width={barW * final[i]} height={rowH - 8} fill={C.accent} />
                  <text className="svg-label-mono" x={x0 + barW + 8} y={rowH / 2} dy="0.32em">
                    {(final[i] * 100).toFixed(1)}%
                  </text>
                  <text className="svg-label-mono svg-muted" x={4} y={rowH / 2} dy="0.32em">z={tok.z.toFixed(1)}</text>
                </g>
              );
            })}
          </svg>
          <div style={{ marginTop: 10, minHeight: 56, display: 'flex', flexWrap: 'wrap', gap: 5 }} aria-live="polite">
            {samples.map((s, i) => (
              <span key={i} className="tag" style={{ fontFamily: 'var(--mono)' }}>{s}</span>
            ))}
          </div>
        </div>
      }
      controls={
        <>
          <Slider label="Temperature T" value={T} min={0.05} max={4} step={0.05} onChange={setT} format={(v) => v.toFixed(2)} />
          <Slider label="Top-p (nucleus)" value={topP} min={0.05} max={1} step={0.01} onChange={setTopP} format={(v) => v.toFixed(2)} />
          <button className="btn btn-primary btn-sm" onClick={sample}>Sample 24 continuations</button>
          <Readouts>
            <Readout label="Entropy H" value={`${H.toFixed(2)} bits`} hl />
            <Readout label="Max possible (uniform)" value={`${Math.log2(TOKENS.length).toFixed(2)} bits`} />
            <Readout label="Tokens kept by top-p" value={`${kept.size} / ${TOKENS.length}`} />
          </Readouts>
          <Note>Blue = raw softmax at temperature T; red = after nucleus truncation and renormalising. T → 0 approaches argmax (greedy); T → ∞ approaches the uniform, maximum-entropy distribution.</Note>
        </>
      }
    />
  );
}
