import { useMemo, useState } from 'react';
import { Axes, C, frame, linePath, Note, Readout, Readouts, scale, Segmented, Slider, VizLayout } from './kit';

type Target = 'wave' | 'bumps' | 'abs' | 'step';
const TARGETS: Record<Target, { label: string; f: (x: number) => number }> = {
  wave: { label: 'sin wave', f: (x) => 0.5 + 0.38 * Math.sin(2 * Math.PI * 1.5 * x) },
  bumps: { label: 'two bumps', f: (x) => 0.15 + 0.7 * Math.exp(-((x - 0.3) ** 2) / 0.004) + 0.45 * Math.exp(-((x - 0.72) ** 2) / 0.012) },
  abs: { label: '|x − ½|', f: (x) => 0.1 + 1.5 * Math.abs(x - 0.5) },
  step: { label: 'jump', f: (x) => (x < 0.55 ? 0.25 : 0.8) + 0.1 * x },
};

const sigma = (z: number) => 1 / (1 + Math.exp(-z));

/**
 * Constructive version of Cybenko/Hornik: a one-hidden-layer network whose
 * i-th neuron is a steep sigmoid switching on at t_i with output weight equal
 * to the jump f(x_i) − f(x_{i−1}).
 */
export default function UniversalApprox() {
  const [target, setTarget] = useState<Target>('wave');
  const [n, setN] = useState(12);
  const [k, setK] = useState(120);
  const [showUnits, setShowUnits] = useState(true);
  const f = TARGETS[target].f;

  const { knots, net, err } = useMemo(() => {
    const knots = Array.from({ length: n + 1 }, (_, i) => i / n);
    const vals = knots.map(f);
    const units = Array.from({ length: n }, (_, i) => ({ t: (knots[i] + knots[i + 1]) / 2, w: vals[i + 1] - vals[i] }));
    const net = (x: number) => vals[0] + units.reduce((s, u) => s + u.w * sigma(k * (x - u.t)), 0);
    let err = 0;
    for (let i = 0; i <= 600; i++) {
      const x = i / 600;
      err = Math.max(err, Math.abs(net(x) - f(x)));
    }
    return { knots, units, net, err, vals };
  }, [f, n, k]);

  const fr = frame(600, 330);
  const x = scale(0, 1, fr.m.l, fr.w - fr.m.r);
  const y = scale(-0.05, 1.05, fr.h - fr.m.b, fr.m.t);
  const xs = Array.from({ length: 401 }, (_, i) => i / 400);

  const units = useMemo(() => {
    const vals = knots.map(f);
    return Array.from({ length: n }, (_, i) => ({ t: (knots[i] + knots[i + 1]) / 2, w: vals[i + 1] - vals[i] }));
  }, [knots, f, n]);

  return (
    <VizLayout
      stage={
        <svg viewBox={`0 0 ${fr.w} ${fr.h}`} role="img" aria-label="Target function and neural network approximation">
          <Axes f={fr} x={x} y={y} xDomain={[0, 1]} yDomain={[0, 1]} xLabel="x" yLabel="output" />
          {showUnits &&
            units.map((u, i) => (
              <path
                key={i}
                d={linePath(xs.map((v) => [x(v), y(0.02 + Math.abs(u.w) * sigma(k * (v - u.t)) * 0.9)]))}
                fill="none"
                stroke={u.w >= 0 ? C.green : C.amber}
                strokeWidth={1}
                opacity={0.45}
              />
            ))}
          <path d={linePath(xs.map((v) => [x(v), y(f(v))]))} fill="none" stroke={C.ink} strokeWidth={2} strokeDasharray="5 4" />
          <path d={linePath(xs.map((v) => [x(v), y(net(v))]))} fill="none" stroke={C.accent} strokeWidth={2.4} />
          <g transform={`translate(${fr.m.l + 10}, ${fr.m.t + 8})`}>
            <line x2={22} stroke={C.ink} strokeDasharray="5 4" strokeWidth={2} />
            <text className="svg-label" x={28} dy="0.32em">target f(x)</text>
            <line y1={16} y2={16} x2={22} stroke={C.accent} strokeWidth={2.4} />
            <text className="svg-label" x={28} y={16} dy="0.32em">network with {n} hidden units</text>
          </g>
        </svg>
      }
      controls={
        <>
          <Segmented
            label="Target function"
            value={target}
            options={(Object.keys(TARGETS) as Target[]).map((t) => ({ value: t, label: TARGETS[t].label }))}
            onChange={setTarget}
          />
          <Slider label="Hidden units N" value={n} min={1} max={60} step={1} onChange={setN} />
          <Slider label="Sigmoid steepness k" value={k} min={5} max={600} step={5} onChange={setK} />
          <Segmented
            label="Show individual neurons"
            value={showUnits ? 'on' : 'off'}
            options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]}
            onChange={(v) => setShowUnits(v === 'on')}
          />
          <Readouts>
            <Readout label="Parameters" value={3 * n + 1} />
            <Readout label="sup |f − net|" value={err.toFixed(4)} hl />
          </Readouts>
          <Note>Raise N and k together and the worst-case error shrinks toward 0 — except at the jump, which is not continuous, so the theorem makes no promise there.</Note>
        </>
      }
    />
  );
}
