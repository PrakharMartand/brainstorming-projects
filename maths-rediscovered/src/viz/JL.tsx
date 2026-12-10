import { useMemo, useState } from 'react';
import { gaussian, mulberry32 } from '../lib/rng';
import { C, Note, Readout, Readouts, Slider, VizLayout } from './kit';

const D = 1000;
const NPTS = 50;

/**
 * Projects NPTS points from R^1000 to R^k with a Gaussian matrix scaled by 1/√k
 * and histograms the ratio ‖f(u) − f(v)‖² / ‖u − v‖² over all pairs.
 */
export default function JL() {
  const [k, setK] = useState(120);
  const [eps, setEps] = useState(0.25);
  const [seed, setSeed] = useState(1);

  const points = useMemo(() => {
    const r = mulberry32(99);
    // Points with structure: a few clusters plus noise, so distances vary.
    const centers = Array.from({ length: 5 }, () => Float64Array.from({ length: D }, () => gaussian(r) * 2));
    return Array.from({ length: NPTS }, (_, i) => Float64Array.from(centers[i % 5], (c) => c + gaussian(r)));
  }, []);

  const ratios = useMemo(() => {
    const r = mulberry32(seed * 7919);
    const R = Array.from({ length: k }, () => Float64Array.from({ length: D }, () => gaussian(r) / Math.sqrt(k)));
    const proj = points.map((p) => Float64Array.from(R, (row) => { let s = 0; for (let j = 0; j < D; j++) s += row[j] * p[j]; return s; }));
    const out: number[] = [];
    for (let a = 0; a < NPTS; a++)
      for (let b = a + 1; b < NPTS; b++) {
        let hi = 0, lo = 0;
        for (let j = 0; j < D; j++) hi += (points[a][j] - points[b][j]) ** 2;
        for (let j = 0; j < k; j++) lo += (proj[a][j] - proj[b][j]) ** 2;
        out.push(lo / hi);
      }
    return out;
  }, [points, k, seed]);

  const inside = ratios.filter((x) => x >= 1 - eps && x <= 1 + eps).length / ratios.length;
  const kBound = Math.ceil((4 * Math.log(NPTS)) / (eps * eps / 2 - eps ** 3 / 3));
  const worst = Math.max(...ratios.map((x) => Math.abs(x - 1)));

  const lo = 0.3, hi = 1.7, bins = 56;
  const hist = new Array(bins).fill(0);
  ratios.forEach((x) => {
    const b = Math.floor(((Math.min(Math.max(x, lo), hi - 1e-9) - lo) / (hi - lo)) * bins);
    hist[b]++;
  });
  const maxH = Math.max(...hist);
  const sx = (v: number) => 40 + ((v - lo) / (hi - lo)) * 540;

  return (
    <VizLayout
      stage={
        <svg viewBox="0 0 600 300" role="img" aria-label="Histogram of distance distortion after random projection">
          <rect x={sx(1 - eps)} y={20} width={sx(1 + eps) - sx(1 - eps)} height={240} fill={C.greenSoft} />
          {hist.map((h, i) => (
            <rect key={i} x={40 + (i * 540) / bins + 1} y={260 - (h / maxH) * 220} width={540 / bins - 2} height={(h / maxH) * 220} fill={Math.abs(lo + ((i + 0.5) * (hi - lo)) / bins - 1) <= eps ? C.accent : C.ruleStrong} />
          ))}
          <line x1={40} x2={580} y1={260} y2={260} stroke={C.ruleStrong} />
          {[0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6].map((v) => (
            <text key={v} className="svg-label-mono" x={sx(v)} y={276} textAnchor="middle">{v.toFixed(1)}</text>
          ))}
          <line x1={sx(1)} x2={sx(1)} y1={14} y2={260} stroke={C.ink} strokeDasharray="3 3" />
          <text className="svg-label" x={sx(1 + eps) + 6} y={34}>1 ± ε band</text>
          <text className="svg-label" x={40} y={294}>‖f(u) − f(v)‖² / ‖u − v‖² over all {ratios.length} pairs</text>
        </svg>
      }
      controls={
        <>
          <Slider label="Target dimension k" value={k} min={4} max={400} step={2} onChange={setK} />
          <Slider label="Tolerance ε" value={eps} min={0.05} max={0.5} step={0.01} onChange={setEps} />
          <button className="btn btn-sm" onClick={() => setSeed(seed + 1)}>Draw a new random matrix</button>
          <Readouts>
            <Readout label="Original dimension" value={D} />
            <Readout label="Pairs within 1 ± ε" value={`${(inside * 100).toFixed(1)}%`} hl />
            <Readout label="Worst distortion" value={worst.toFixed(3)} />
            <Readout label="k guaranteeing all pairs" value={kBound} />
          </Readouts>
          <Note>The guarantee depends on the number of points (via log n), never on the original dimension. In practice far smaller k than the bound already works — the bound is a worst case.</Note>
        </>
      }
    />
  );
}
