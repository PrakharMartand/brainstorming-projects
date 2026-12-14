import { useEffect, useId, useRef, type ReactNode } from 'react';

/* ---------------------------------------------------------------------------
   Shared building blocks for the live diagrams.
   --------------------------------------------------------------------------- */

export function VizLayout({ stage, controls }: { stage: ReactNode; controls: ReactNode }) {
  return (
    <div className="viz-body">
      <div className="viz-stage">{stage}</div>
      <div className="viz-controls">{controls}</div>
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
}: {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  const id = useId();
  return (
    <div className="control">
      <label htmlFor={id}>
        <span>{label}</span>
        <output htmlFor={id}>{format ? format(value) : value}</output>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: ReactNode;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="control">
      <div className="control-label">{label}</div>
      <div className="segmented" role="group">
        {options.map((o) => (
          <button key={String(o.value)} className="chip" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Readouts({ children }: { children: ReactNode }) {
  return <div className="readouts">{children}</div>;
}

export function Readout({ label, value, hl }: { label: ReactNode; value: ReactNode; hl?: boolean }) {
  return (
    <div className={`readout${hl ? ' hl' : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="viz-note" style={{ margin: 0 }}>{children}</p>;
}

/* ---------------------------------------------------------------------------
   Plotting helpers
   --------------------------------------------------------------------------- */

export interface Frame {
  w: number;
  h: number;
  m: { t: number; r: number; b: number; l: number };
}

export const frame = (w: number, h: number, m = { t: 14, r: 14, b: 30, l: 44 }): Frame => ({ w, h, m });

export function scale(d0: number, d1: number, r0: number, r1: number) {
  const k = (r1 - r0) / (d1 - d0 || 1);
  return (v: number) => r0 + (v - d0) * k;
}

export function ticks(d0: number, d1: number, count = 5): number[] {
  const span = d1 - d0;
  if (span <= 0) return [d0];
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const step = (norm >= 5 ? 5 : norm >= 2 ? 2 : 1) * mag;
  const out: number[] = [];
  for (let v = Math.ceil(d0 / step) * step; v <= d1 + step * 1e-9; v += step) out.push(Number(v.toFixed(10)));
  return out;
}

export function Axes({
  f,
  x,
  y,
  xDomain,
  yDomain,
  xLabel,
  yLabel,
  xFmt = (v) => String(v),
  yFmt = (v) => String(v),
  xTicks,
  yTicks,
  grid = true,
}: {
  f: Frame;
  x: (v: number) => number;
  y: (v: number) => number;
  xDomain: [number, number];
  yDomain: [number, number];
  xLabel?: string;
  yLabel?: string;
  xFmt?: (v: number) => string;
  yFmt?: (v: number) => string;
  xTicks?: number[];
  yTicks?: number[];
  grid?: boolean;
}) {
  const xt = xTicks ?? ticks(xDomain[0], xDomain[1], 6);
  const yt = yTicks ?? ticks(yDomain[0], yDomain[1], 5);
  const { w, h, m } = f;
  return (
    <g className="ax">
      {grid &&
        yt.map((v) => <line key={`gy${v}`} className="grid-line" x1={m.l} x2={w - m.r} y1={y(v)} y2={y(v)} />)}
      <line x1={m.l} x2={w - m.r} y1={h - m.b} y2={h - m.b} />
      <line x1={m.l} x2={m.l} y1={m.t} y2={h - m.b} />
      {xt.map((v) => (
        <g key={`x${v}`} transform={`translate(${x(v)},${h - m.b})`}>
          <line y2={4} />
          <text y={15} textAnchor="middle">{xFmt(v)}</text>
        </g>
      ))}
      {yt.map((v) => (
        <g key={`y${v}`} transform={`translate(${m.l},${y(v)})`}>
          <line x2={-4} />
          <text x={-7} dy="0.32em" textAnchor="end">{yFmt(v)}</text>
        </g>
      ))}
      {xLabel && (
        <text x={w - m.r} y={h - 4} textAnchor="end">{xLabel}</text>
      )}
      {yLabel && (
        <text x={m.l + 4} y={m.t - 2} textAnchor="start">{yLabel}</text>
      )}
    </g>
  );
}

export function linePath(pts: [number, number][]): string {
  let d = '';
  let pen = false;
  for (const [px, py] of pts) {
    if (!Number.isFinite(px) || !Number.isFinite(py)) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${px.toFixed(2)},${py.toFixed(2)}`;
    pen = true;
  }
  return d;
}

/** requestAnimationFrame loop that runs while `running` is true. */
export function useRaf(running: boolean, tick: (dtMs: number) => void) {
  const cb = useRef(tick);
  cb.current = tick;
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      cb.current(now - last);
      last = now;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running]);
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Shared palette pulled from CSS so diagrams follow the theme. */
export const C = {
  ink: 'var(--ink)',
  ink2: 'var(--ink-2)',
  muted: 'var(--muted)',
  rule: 'var(--rule)',
  ruleStrong: 'var(--rule-strong)',
  accent: 'var(--accent)',
  accentSoft: 'var(--accent-soft)',
  blue: 'var(--blue)',
  blueSoft: 'var(--blue-soft)',
  green: 'var(--green)',
  greenSoft: 'var(--green-soft)',
  amber: 'var(--amber)',
  amberSoft: 'var(--amber-soft)',
  paper2: 'var(--paper-2)',
  card: 'var(--card)',
};
