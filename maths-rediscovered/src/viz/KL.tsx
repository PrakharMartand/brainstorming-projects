import { useMemo, useState } from 'react';
import { normPdf } from '../lib/rng';
import { Axes, C, frame, linePath, Note, Readout, Readouts, scale, Segmented, Slider, VizLayout } from './kit';

const XS = Array.from({ length: 601 }, (_, i) => -8 + (i * 16) / 600);
const DX = 16 / 600;

function klNumeric(p: (x: number) => number, q: (x: number) => number) {
  let s = 0;
  for (const x of XS) {
    const a = p(x), b = q(x);
    if (a > 1e-300) s += a * Math.log(a / Math.max(b, 1e-300)) * DX;
  }
  return s;
}

export default function KL() {
  const [mode, setMode] = useState<'pair' | 'fit'>('pair');
  const [mp, setMp] = useState(0);
  const [sp, setSp] = useState(1);
  const [mq, setMq] = useState(1.5);
  const [sq, setSq] = useState(1.6);
  const [sep, setSep] = useState(3);

  const fr = frame(600, 300);
  const x = scale(-8, 8, fr.m.l, fr.w - fr.m.r);

  if (mode === 'pair') {
    const P = (t: number) => normPdf(t, mp, sp);
    const Q = (t: number) => normPdf(t, mq, sq);
    const klPQ = Math.log(sq / sp) + (sp * sp + (mp - mq) ** 2) / (2 * sq * sq) - 0.5;
    const klQP = Math.log(sp / sq) + (sq * sq + (mq - mp) ** 2) / (2 * sp * sp) - 0.5;
    const ymax = Math.max(normPdf(0, 0, sp), normPdf(0, 0, sq)) * 1.15;
    const y = scale(-ymax * 0.35, ymax, fr.h - fr.m.b, fr.m.t);
    const integrand = XS.map((t) => [x(t), y(P(t) * Math.log(Math.max(P(t), 1e-300) / Math.max(Q(t), 1e-300)))] as [number, number]);
    return (
      <VizLayout
        stage={
          <svg viewBox={`0 0 ${fr.w} ${fr.h}`} role="img" aria-label="Two Gaussian densities and the KL integrand">
            <Axes f={fr} x={x} y={y} xDomain={[-8, 8]} yDomain={[0, ymax]} yTicks={[0]} xLabel="x" />
            <path d={`${linePath(integrand)}L${x(8)},${y(0)}L${x(-8)},${y(0)}Z`} fill={C.amberSoft} stroke={C.amber} strokeWidth={1} />
            <path d={linePath(XS.map((t) => [x(t), y(P(t))]))} fill="none" stroke={C.accent} strokeWidth={2.4} />
            <path d={linePath(XS.map((t) => [x(t), y(Q(t))]))} fill="none" stroke={C.blue} strokeWidth={2.4} />
            <text className="svg-label" x={fr.m.l + 8} y={fr.m.t + 10} style={{ fill: 'var(--accent)' }}>P (data)</text>
            <text className="svg-label" x={fr.m.l + 8} y={fr.m.t + 26} style={{ fill: 'var(--blue)' }}>Q (model)</text>
            <text className="svg-label" x={fr.m.l + 8} y={fr.m.t + 42} style={{ fill: 'var(--amber)' }}>p·log(p/q) — area = KL(P‖Q)</text>
          </svg>
        }
        controls={
          <>
            <Segmented label="Mode" value={mode} options={[{ value: 'pair', label: 'Compare two' }, { value: 'fit', label: 'Forward vs reverse fit' }]} onChange={setMode} />
            <Slider label="μ_P" value={mp} min={-4} max={4} step={0.1} onChange={setMp} />
            <Slider label="σ_P" value={sp} min={0.3} max={3} step={0.05} onChange={setSp} />
            <Slider label="μ_Q" value={mq} min={-4} max={4} step={0.1} onChange={setMq} />
            <Slider label="σ_Q" value={sq} min={0.3} max={3} step={0.05} onChange={setSq} />
            <Readouts>
              <Readout label="KL(P‖Q)" value={`${klPQ.toFixed(4)} nats`} hl />
              <Readout label="KL(Q‖P)" value={`${klQP.toFixed(4)} nats`} />
              <Readout label="Numerical check" value={klNumeric(P, Q).toFixed(4)} />
            </Readouts>
            <Note>KL is never negative and is 0 only when the curves coincide — but it is not symmetric. Note the integrand dips below zero in places; Gibbs' inequality says the total cannot.</Note>
          </>
        }
      />
    );
  }

  return <FitMode sep={sep} setSep={setSep} setMode={setMode} />;
}

function FitMode({ sep, setSep, setMode }: { sep: number; setSep: (v: number) => void; setMode: (m: 'pair' | 'fit') => void }) {
  const P = (t: number) => 0.5 * normPdf(t, -sep / 2, 0.8) + 0.5 * normPdf(t, sep / 2, 0.8);
  const fits = useMemo(() => {
    // Forward KL(P‖Q) over Gaussians is minimised by moment matching.
    const mean = 0;
    const varP = 0.64 + (sep / 2) ** 2;
    const fwd = { mu: mean, s: Math.sqrt(varP) };
    // Reverse KL(Q‖P): grid search (mode-seeking).
    let best = { mu: 0, s: 1, v: Infinity };
    for (let mu = -4; mu <= 0.001; mu += 0.05) {
      for (let s = 0.3; s <= 3; s += 0.05) {
        const Q = (t: number) => normPdf(t, mu, s);
        const v = klNumeric(Q, P);
        if (v < best.v) best = { mu, s, v };
      }
    }
    return { fwd, rev: best };
  }, [sep]);

  const fr = frame(600, 300);
  const x = scale(-8, 8, fr.m.l, fr.w - fr.m.r);
  const ymax = 0.55;
  const y = scale(0, ymax, fr.h - fr.m.b, fr.m.t);
  const Qf = (t: number) => normPdf(t, fits.fwd.mu, fits.fwd.s);
  const Qr = (t: number) => normPdf(t, fits.rev.mu, fits.rev.s);
  return (
    <VizLayout
      stage={
        <svg viewBox={`0 0 ${fr.w} ${fr.h}`} role="img" aria-label="Forward and reverse KL fits to a bimodal distribution">
          <Axes f={fr} x={x} y={y} xDomain={[-8, 8]} yDomain={[0, ymax]} xLabel="x" />
          <path d={`${linePath(XS.map((t) => [x(t), y(P(t))]))}L${x(8)},${y(0)}L${x(-8)},${y(0)}Z`} fill={C.paper2} stroke={C.ink} strokeWidth={1.6} />
          <path d={linePath(XS.map((t) => [x(t), y(Qf(t))]))} fill="none" stroke={C.blue} strokeWidth={2.4} />
          <path d={linePath(XS.map((t) => [x(t), y(Qr(t))]))} fill="none" stroke={C.accent} strokeWidth={2.4} />
          <text className="svg-label" x={fr.m.l + 8} y={fr.m.t + 10}>P: two modes (e.g. two valid answers)</text>
          <text className="svg-label" x={fr.m.l + 8} y={fr.m.t + 26} style={{ fill: 'var(--blue)' }}>argmin KL(P‖Q): mass-covering</text>
          <text className="svg-label" x={fr.m.l + 8} y={fr.m.t + 42} style={{ fill: 'var(--accent)' }}>argmin KL(Q‖P): mode-seeking</text>
        </svg>
      }
      controls={
        <>
          <Segmented label="Mode" value={'fit' as const} options={[{ value: 'pair', label: 'Compare two' }, { value: 'fit', label: 'Forward vs reverse fit' }]} onChange={setMode} />
          <Slider label="Mode separation" value={sep} min={0} max={7} step={0.25} onChange={setSep} />
          <Readouts>
            <Readout label="Forward fit (μ, σ)" value={`${fits.fwd.mu.toFixed(2)}, ${fits.fwd.s.toFixed(2)}`} />
            <Readout label="Reverse fit (μ, σ)" value={`${fits.rev.mu.toFixed(2)}, ${fits.rev.s.toFixed(2)}`} hl />
          </Readouts>
          <Note>Maximum-likelihood pre-training minimises forward KL, so models spread mass over everything seen. RLHF's KL-regularised objective and distillation-on-own-samples use reverse KL, which locks onto one mode — one reason tuned models are less diverse.</Note>
        </>
      }
    />
  );
}
