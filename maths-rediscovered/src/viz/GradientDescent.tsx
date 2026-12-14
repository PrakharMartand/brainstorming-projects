import { useMemo, useState } from 'react';
import { C, linePath, Note, Readout, Readouts, Segmented, Slider, VizLayout } from './kit';

const STEPS = 60;

/**
 * f(x, y) = ½(μx² + Ly²) — a quadratic with curvatures μ ≤ L.
 * Plain gradient descent with η ≤ 1/L satisfies f(x_k) − f* ≤ L‖x₀ − x*‖² / (2k),
 * and because f is μ-strongly convex, the gap also falls like (1 − μ/L)^{2k}.
 */
export default function GradientDescent() {
  const [kappa, setKappa] = useState(10);
  const [etaFrac, setEtaFrac] = useState(1); // η = etaFrac / L
  const [momentum, setMomentum] = useState<'off' | 'on'>('off');
  const [start, setStart] = useState<[number, number]>([-4.2, 2.6]);

  const L = 1;
  const mu = L / kappa;
  const eta = etaFrac / L;
  const beta = momentum === 'on' ? ((Math.sqrt(kappa) - 1) / (Math.sqrt(kappa) + 1)) ** 2 : 0;
  const f = (x: number, y: number) => 0.5 * (mu * x * x + L * y * y);

  const path = useMemo(() => {
    const pts: [number, number][] = [start];
    let [x, y] = start;
    let vx = 0, vy = 0;
    for (let k = 0; k < STEPS; k++) {
      const gx = mu * x, gy = L * y;
      vx = beta * vx - eta * gx;
      vy = beta * vy - eta * gy;
      x += vx;
      y += vy;
      if (!Number.isFinite(x) || Math.abs(x) > 1e6) break;
      pts.push([x, y]);
    }
    return pts;
  }, [start, mu, eta, beta]);

  const W = 380, H = 300;
  const sx = (v: number) => W / 2 + v * 40;
  const sy = (v: number) => H / 2 - v * 40;
  const levels = [0.05, 0.2, 0.5, 1, 2, 3.5, 5.5, 8];

  const r0sq = start[0] ** 2 + start[1] ** 2;
  const gaps = path.map(([x, y]) => Math.max(f(x, y), 1e-16));
  const gx = (k: number) => 420 + (k / STEPS) * 190;
  const lgMin = -12, lgMax = Math.log10(Math.max(gaps[0], L * r0sq) * 2);
  const gy = (v: number) => 270 - ((Math.log10(Math.max(v, 1e-16)) - lgMin) / (lgMax - lgMin)) * 240;
  const diverged = path.length < STEPS + 1 || gaps[gaps.length - 1] > gaps[0];

  return (
    <VizLayout
      stage={
        <svg
          viewBox="0 0 630 300"
          role="img"
          aria-label="Gradient descent path on a quadratic bowl and convergence plot"
          onClick={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
            const px = ((e.clientX - r.left) / r.width) * 630;
            const py = ((e.clientY - r.top) / r.height) * 300;
            if (px < W) setStart([(px - W / 2) / 40, -(py - H / 2) / 40]);
          }}
          style={{ cursor: 'crosshair' }}
        >
          <clipPath id="gd-clip"><rect width={W} height={H} /></clipPath>
          <g clipPath="url(#gd-clip)">
            {levels.map((c) => (
              <ellipse key={c} cx={sx(0)} cy={sy(0)} rx={Math.sqrt((2 * c) / mu) * 40} ry={Math.sqrt((2 * c) / L) * 40} fill="none" stroke={C.ruleStrong} />
            ))}
            <path d={linePath(path.map(([x, y]) => [sx(x), sy(y)]))} fill="none" stroke={C.accent} strokeWidth={1.8} />
            {path.map(([x, y], i) => (
              <circle key={i} cx={sx(x)} cy={sy(y)} r={i === 0 ? 4.5 : 2.2} fill={i === 0 ? C.ink : C.accent} />
            ))}
            <circle cx={sx(0)} cy={sy(0)} r={4} fill="none" stroke={C.green} strokeWidth={2} />
          </g>
          <text className="svg-label-mono" x={8} y={H - 8}>click to move the start point</text>

          <line x1={420} x2={610} y1={270} y2={270} stroke={C.ruleStrong} />
          <line x1={420} x2={420} y1={30} y2={270} stroke={C.ruleStrong} />
          {[-12, -8, -4, 0].filter((v) => v <= lgMax).map((v) => (
            <text key={v} className="svg-label-mono" x={414} y={gy(10 ** v)} dy="0.32em" textAnchor="end">1e{v}</text>
          ))}
          <text className="svg-label" x={420} y={20}>f(xₖ) − f*  (log scale)</text>
          <text className="svg-label-mono" x={610} y={288} textAnchor="end">k = {STEPS}</text>
          {etaFrac <= 1 && momentum === 'off' && (
            <path
              d={linePath(Array.from({ length: STEPS }, (_, i) => [gx(i + 1), gy((L * r0sq) / (2 * (i + 1)))]))}
              fill="none"
              stroke={C.blue}
              strokeDasharray="4 3"
              strokeWidth={1.6}
            />
          )}
          <path d={linePath(gaps.map((v, k) => [gx(k), gy(v)]))} fill="none" stroke={C.accent} strokeWidth={2} />
          {etaFrac <= 1 && momentum === 'off' && (
            <text className="svg-label-mono" x={gx(STEPS * 0.35)} y={gy((L * r0sq) / (2 * STEPS * 0.35)) - 8} style={{ fill: 'var(--blue)' }}>
              L‖x₀−x*‖²/2k
            </text>
          )}
        </svg>
      }
      controls={
        <>
          <Slider label="Condition number κ = L/μ" value={kappa} min={1} max={60} step={1} onChange={setKappa} />
          <Slider label="Step size η · L" value={etaFrac} min={0.05} max={2.2} step={0.05} onChange={setEtaFrac} format={(v) => v.toFixed(2)} />
          <Segmented
            label="Heavy-ball momentum"
            value={momentum}
            options={[{ value: 'off', label: 'Off' }, { value: 'on', label: 'Optimal β' }]}
            onChange={setMomentum}
          />
          <Readouts>
            <Readout label="Gap after 60 steps" value={diverged ? 'diverged' : gaps[gaps.length - 1].toExponential(2)} hl />
            <Readout label="Contraction (1 − μη)" value={(1 - mu * eta).toFixed(3)} />
            {momentum === 'on' && <Readout label="β" value={beta.toFixed(3)} />}
          </Readouts>
          <Note>Push η·L past 2 and the steep direction overshoots and diverges. Large κ makes plain descent crawl along the valley floor; momentum improves the rate from (1−1/κ) to roughly (1−1/√κ).</Note>
        </>
      }
    />
  );
}
