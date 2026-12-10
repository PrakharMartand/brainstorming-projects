import { useMemo, useState } from 'react';
import { C, Note, Readout, Readouts, Slider, VizLayout } from './kit';

const SYMBOLS = ['e', 't', 'a', 'o', 'n', 'z'];
const INIT = [34, 22, 16, 13, 10, 5];

/** Huffman code lengths + codewords for a probability vector. */
export function huffman(p: number[]): { lengths: number[]; codes: string[] } {
  type Node = { w: number; leaves: number[] };
  let nodes: Node[] = p.map((w, i) => ({ w, leaves: [i] }));
  const codes = p.map(() => '');
  if (p.length === 1) return { lengths: [1], codes: ['0'] };
  while (nodes.length > 1) {
    nodes.sort((a, b) => a.w - b.w);
    const [a, b] = nodes;
    a.leaves.forEach((i) => (codes[i] = '0' + codes[i]));
    b.leaves.forEach((i) => (codes[i] = '1' + codes[i]));
    nodes = [{ w: a.w + b.w, leaves: [...a.leaves, ...b.leaves] }, ...nodes.slice(2)];
  }
  return { lengths: codes.map((c) => c.length), codes };
}

const entropy = (p: number[]) => -p.reduce((s, x) => s + (x > 0 ? x * Math.log2(x) : 0), 0);

/** Expected Huffman length per symbol when coding blocks of n symbols. */
function blockRate(p: number[], n: number): number {
  let probs = [1];
  for (let k = 0; k < n; k++) probs = probs.flatMap((a) => p.map((b) => a * b));
  const { lengths } = huffman(probs);
  return lengths.reduce((s, l, i) => s + l * probs[i], 0) / n;
}

export default function SourceCoding() {
  const [w, setW] = useState(INIT);
  const total = w.reduce((a, b) => a + b, 0);
  const p = w.map((x) => x / total);
  const H = entropy(p);
  const { lengths, codes } = useMemo(() => huffman(p), [w]);
  const Lbar = lengths.reduce((s, l, i) => s + l * p[i], 0);
  const rates = useMemo(() => [1, 2, 3].map((n) => blockRate(p, n)), [w]);

  const maxBits = Math.max(Math.log2(SYMBOLS.length) + 1.2, Lbar + 0.3);
  const bx = (v: number) => 30 + (v / maxBits) * 540;

  return (
    <VizLayout
      stage={
        <div>
          <table className="review-table" style={{ fontSize: 13.5 }}>
            <thead>
              <tr>
                <th>Symbol</th>
                <th>p(x)</th>
                <th>−log₂ p(x)</th>
                <th>Huffman codeword</th>
                <th>Length</th>
              </tr>
            </thead>
            <tbody>
              {SYMBOLS.map((s, i) => (
                <tr key={s}>
                  <td style={{ fontFamily: 'var(--mono)' }}>{s}</td>
                  <td style={{ fontFamily: 'var(--mono)' }}>{p[i].toFixed(3)}</td>
                  <td style={{ fontFamily: 'var(--mono)' }}>{p[i] > 0 ? (-Math.log2(p[i])).toFixed(2) : '∞'}</td>
                  <td style={{ fontFamily: 'var(--mono)', color: 'var(--accent)' }}>{codes[i]}</td>
                  <td style={{ fontFamily: 'var(--mono)' }}>{lengths[i]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <svg viewBox="0 0 600 150" style={{ marginTop: 14 }} role="img" aria-label="Entropy versus achieved code length">
            <line x1={bx(0)} x2={bx(maxBits)} y1={118} y2={118} stroke={C.ruleStrong} />
            {Array.from({ length: Math.floor(maxBits) + 1 }, (_, b) => (
              <g key={b}>
                <line x1={bx(b)} x2={bx(b)} y1={118} y2={122} stroke={C.ruleStrong} />
                <text className="svg-label-mono" x={bx(b)} y={136} textAnchor="middle">{b}</text>
              </g>
            ))}
            <rect x={bx(H)} y={20} width={bx(H + 1) - bx(H)} height={92} fill={C.greenSoft} />
            <text className="svg-label" x={bx(H) + 4} y={14}>guaranteed window [H, H+1)</text>
            <line x1={bx(H)} x2={bx(H)} y1={20} y2={118} stroke={C.green} strokeWidth={2} />
            <text className="svg-label-mono" x={bx(H) - 4} y={36} textAnchor="end" style={{ fill: 'var(--green)' }}>H = {H.toFixed(3)}</text>
            {rates.map((r, n) => (
              <g key={n}>
                <circle cx={bx(r)} cy={58 + n * 20} r={5} fill={n === 0 ? C.accent : C.blue} />
                <text className="svg-label-mono" x={bx(r) + 9} y={58 + n * 20} dy="0.32em">
                  blocks of {n + 1}: {r.toFixed(3)} bits/sym
                </text>
              </g>
            ))}
            <line x1={bx(Math.log2(6))} x2={bx(Math.log2(6))} y1={20} y2={118} stroke={C.muted} strokeDasharray="3 3" />
            <text className="svg-label-mono svg-muted" x={bx(Math.log2(6)) + 4} y={110}>fixed-length: log₂6</text>
          </svg>
        </div>
      }
      controls={
        <>
          {SYMBOLS.map((s, i) => (
            <Slider
              key={s}
              label={<>weight of “{s}”</>}
              value={w[i]}
              min={0}
              max={60}
              step={1}
              onChange={(v) => setW(w.map((x, j) => (j === i ? v : x)).map((x, j, arr) => (arr.every((y) => y === 0) && j === 0 ? 1 : x)))}
            />
          ))}
          <Readouts>
            <Readout label="Entropy H(X)" value={`${H.toFixed(3)} bits`} />
            <Readout label="Huffman avg length L" value={`${Lbar.toFixed(3)} bits`} hl />
            <Readout label="Redundancy L − H" value={(Lbar - H).toFixed(3)} />
          </Readouts>
          <Note>No prefix code can beat H; Huffman always lands in [H, H+1). Coding longer blocks squeezes the per-symbol cost toward H — the source coding theorem in action.</Note>
        </>
      }
    />
  );
}
