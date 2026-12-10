import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { C, Note, Readout, Readouts, Segmented, Slider, VizLayout } from './kit';

const N = 64;

type Img = 'glyphs' | 'waves' | 'noise';

/** Rasterises a small test "image" into an N×N matrix with entries in [0,1]. */
function makeMatrix(kind: Img): number[][] {
  const A: number[][] = [];
  if (kind === 'glyphs') {
    const cv = document.createElement('canvas');
    cv.width = N;
    cv.height = N;
    const g = cv.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, N, N);
    g.fillStyle = '#000';
    g.font = 'bold 34px Georgia, serif';
    g.textAlign = 'center';
    g.fillText('∑', 20, 38);
    g.font = 'bold 26px Georgia, serif';
    g.fillText('AI', 46, 56);
    g.beginPath();
    g.arc(46, 18, 10, 0, Math.PI * 2);
    g.lineWidth = 3;
    g.stroke();
    const d = g.getImageData(0, 0, N, N).data;
    for (let i = 0; i < N; i++) {
      A.push([]);
      for (let j = 0; j < N; j++) A[i].push(1 - d[(i * N + j) * 4] / 255);
    }
    return A;
  }
  let s = 12345;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < N; i++) {
    A.push([]);
    for (let j = 0; j < N; j++) {
      const u = i / N, v = j / N;
      A[i].push(kind === 'waves' ? 0.5 + 0.25 * Math.sin(6 * u) * Math.cos(4 * v) + 0.2 * Math.sin(9 * (u + v)) : rnd());
    }
  }
  return A;
}

/** Cyclic Jacobi eigen-decomposition of a symmetric matrix. Returns eigenvalues (desc) and column eigenvectors. */
function jacobiEig(S: number[][]): { vals: number[]; vecs: number[][] } {
  const n = S.length;
  const a = S.map((r) => [...r]);
  const V: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 12; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += a[p][q] * a[p][q];
    if (off < 1e-18) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p][q]) < 1e-15) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) {
          const akp = a[k][p], akq = a[k][q];
          a[k][p] = c * akp - s * akq;
          a[k][q] = s * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = a[p][k], aqk = a[q][k];
          a[p][k] = c * apk - s * aqk;
          a[q][k] = s * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = V[k][p], vkq = V[k][q];
          V[k][p] = c * vkp - s * vkq;
          V[k][q] = s * vkp + c * vkq;
        }
      }
    }
  }
  const order = a.map((r, i) => [r[i], i] as const).sort((x, y) => y[0] - x[0]);
  return { vals: order.map(([v]) => v), vecs: order.map(([, i]) => V.map((row) => row[i])) };
}

function svd(A: number[][]) {
  const n = A.length;
  const AtA = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => A.reduce((s, row) => s + row[i] * row[j], 0)));
  const { vals, vecs } = jacobiEig(AtA);
  const sigma = vals.map((v) => Math.sqrt(Math.max(v, 0)));
  const U = vecs.map((v, k) => A.map((row) => (sigma[k] > 1e-12 ? row.reduce((s, x, j) => s + x * v[j], 0) / sigma[k] : 0)));
  return { sigma, U, V: vecs };
}

function draw(cv: HTMLCanvasElement | null, M: number[][]) {
  if (!cv) return;
  const g = cv.getContext('2d')!;
  const img = g.createImageData(N, N);
  const dark = document.documentElement.dataset.theme === 'dark';
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const v = Math.min(1, Math.max(0, M[i][j]));
      const shade = dark ? 20 + v * 215 : 250 - v * 225;
      const o = (i * N + j) * 4;
      img.data[o] = shade;
      img.data[o + 1] = shade * 0.97;
      img.data[o + 2] = shade * 0.92;
      img.data[o + 3] = 255;
    }
  g.putImageData(img, 0, 0);
}

export default function EckartYoung() {
  const [kind, setKind] = useState<Img>('glyphs');
  const [k, setK] = useState(6);
  const A = useMemo(() => makeMatrix(kind), [kind]);
  const { sigma, U, V } = useMemo(() => svd(A), [A]);
  const Ak = useMemo(
    () => A.map((_, i) => A.map((__, j) => { let s = 0; for (let r = 0; r < k; r++) s += sigma[r] * U[r][i] * V[r][j]; return s; })),
    [A, sigma, U, V, k],
  );
  const err = Math.sqrt(A.reduce((s, row, i) => s + row.reduce((t, x, j) => t + (x - Ak[i][j]) ** 2, 0), 0));
  const tail = Math.sqrt(sigma.slice(k).reduce((s, x) => s + x * x, 0));
  const energy = sigma.slice(0, k).reduce((s, x) => s + x * x, 0) / sigma.reduce((s, x) => s + x * x, 0);

  const orig = useRef<HTMLCanvasElement>(null);
  const recon = useRef<HTMLCanvasElement>(null);
  useEffect(() => draw(orig.current, A), [A]);
  useEffect(() => draw(recon.current, Ak), [Ak]);

  const maxS = sigma[0];
  const shown = 40;
  return (
    <VizLayout
      stage={
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {[
              ['Original A (rank ' + sigma.filter((s) => s > 1e-6 * maxS).length + ')', orig],
              [`Best rank-${k} approximation Aₖ`, recon],
            ].map(([label, ref]) => (
              <figure key={label as string} style={{ margin: 0 }}>
                <canvas ref={ref as RefObject<HTMLCanvasElement>} width={N} height={N} style={{ width: '100%', imageRendering: 'pixelated', border: '1px solid var(--rule)', borderRadius: 4 }} />
                <figcaption className="viz-note" style={{ marginTop: 4 }}>{label as string}</figcaption>
              </figure>
            ))}
          </div>
          <svg viewBox="0 0 600 120" style={{ marginTop: 12 }} role="img" aria-label="Singular value spectrum">
            <text className="svg-label" x={0} y={12}>Singular values σᵢ (first {shown})</text>
            {sigma.slice(0, shown).map((s, i) => (
              <rect key={i} x={i * (600 / shown) + 1} y={110 - (s / maxS) * 90} width={600 / shown - 3} height={(s / maxS) * 90} fill={i < k ? C.accent : C.ruleStrong} />
            ))}
          </svg>
        </div>
      }
      controls={
        <>
          <Segmented label="Matrix" value={kind} options={[{ value: 'glyphs', label: 'Glyphs' }, { value: 'waves', label: 'Smooth field' }, { value: 'noise', label: 'Noise' }]} onChange={setKind} />
          <Slider label="Rank k" value={k} min={1} max={40} step={1} onChange={setK} />
          <Readouts>
            <Readout label={<>‖A − A<sub>k</sub>‖<sub>F</sub> measured</>} value={err.toFixed(4)} hl />
            <Readout label={<>√(Σ<sub>i&gt;k</sub> σ<sub>i</sub>²) theorem</>} value={tail.toFixed(4)} hl />
            <Readout label={<>‖A − A<sub>k</sub>‖<sub>2</sub> = σ<sub>k+1</sub></>} value={(sigma[k] ?? 0).toFixed(4)} />
            <Readout label="Energy kept" value={`${(energy * 100).toFixed(1)}%`} />
            <Readout label="Numbers stored" value={`${k * (2 * N + 1)} / ${N * N}`} />
          </Readouts>
          <Note>The two highlighted numbers match exactly — the error of truncated SVD is the energy in the discarded singular values, and no other rank-k matrix does better. Noise has a flat spectrum, so it barely compresses.</Note>
        </>
      }
    />
  );
}
