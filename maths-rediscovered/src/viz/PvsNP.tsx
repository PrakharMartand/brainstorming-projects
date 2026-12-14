import { useMemo, useState } from 'react';
import { mulberry32 } from '../lib/rng';
import { C, linePath, Note, Readout, Readouts, Slider, VizLayout } from './kit';

type Clause = [number, number, number]; // literals: +i / −i (1-based)

/** Random 3-SAT with a planted solution, so a satisfying assignment exists. */
function instance(n: number, seed: number) {
  const r = mulberry32(seed);
  const planted = Array.from({ length: n }, () => r() < 0.5);
  const m = Math.round(4.0 * n);
  const clauses: Clause[] = [];
  while (clauses.length < m) {
    const vars = new Set<number>();
    while (vars.size < 3) vars.add(1 + Math.floor(r() * n));
    const c = [...vars].map((v) => (r() < 0.5 ? v : -v)) as Clause;
    if (c.some((l) => planted[Math.abs(l) - 1] === l > 0)) clauses.push(c);
  }
  return { clauses, planted };
}

const sat = (clauses: Clause[], a: boolean[]) => clauses.every((c) => c.some((l) => a[Math.abs(l) - 1] === l > 0));

export default function PvsNP() {
  const [n, setN] = useState(12);
  const [seed, setSeed] = useState(1);
  const [assign, setAssign] = useState<boolean[]>(() => Array(12).fill(false));

  const inst = useMemo(() => instance(n, seed), [n, seed]);
  const a = assign.length === n ? assign : Array(n).fill(false);
  const satisfied = inst.clauses.filter((c) => c.some((l) => a[Math.abs(l) - 1] === l > 0)).length;
  const ok = satisfied === inst.clauses.length;

  const search = useMemo(() => {
    // brute force in Gray-code-free lexicographic order, counting assignments tried
    let tried = 0;
    const cur = Array(n).fill(false);
    for (let mask = 0; mask < 2 ** n; mask++) {
      for (let i = 0; i < n; i++) cur[i] = Boolean((mask >> i) & 1);
      tried++;
      if (sat(inst.clauses, cur)) return { tried, found: [...cur] };
    }
    return { tried, found: null as boolean[] | null };
  }, [inst, n]);

  const sizes = Array.from({ length: 41 }, (_, i) => 10 + i * 2.5);
  const verifyCost = (k: number) => 3 * 4 * k; // literal checks
  const searchCost = (k: number) => 2 ** k * 3 * 4 * k;
  const ly = (v: number) => 260 - (Math.log10(v) / 33) * 230;
  const lx = (k: number) => 340 + ((k - 10) / 100) * 250;

  return (
    <VizLayout
      stage={
        <svg viewBox="0 0 620 290" role="img" aria-label="3-SAT instance with verification versus search cost">
          <text className="svg-label" x={10} y={16}>Your assignment — click a variable to flip it</text>
          {a.map((v, i) => (
            <g key={i} transform={`translate(${10 + (i % 10) * 30},${26 + Math.floor(i / 10) * 32})`} style={{ cursor: 'pointer' }} onClick={() => setAssign(a.map((x, j) => (j === i ? !x : x)))}>
              <rect width={26} height={26} rx={4} fill={v ? C.blue : C.card} stroke={C.ruleStrong} />
              <text className="svg-label-mono" x={13} y={13} dy="0.32em" textAnchor="middle" style={{ fill: v ? 'var(--card)' : 'var(--ink)', fontSize: 9.5 }}>x{i + 1}</text>
            </g>
          ))}
          <text className="svg-label" x={10} y={112}>Clauses ({inst.clauses.length}) — red = currently violated</text>
          {inst.clauses.map((c, i) => {
            const good = c.some((l) => a[Math.abs(l) - 1] === l > 0);
            const col = i % 16, row = Math.floor(i / 16);
            return <rect key={i} x={10 + col * 18.5} y={120 + row * 14} width={15} height={10} rx={2} fill={good ? C.green : C.accent} opacity={good ? 0.5 : 0.95} />;
          })}
          <text className="svg-label" x={340} y={16}>Work needed (log₁₀ literal checks)</text>
          <line x1={340} x2={590} y1={260} y2={260} stroke={C.ruleStrong} />
          <line x1={340} x2={340} y1={24} y2={260} stroke={C.ruleStrong} />
          <path d={linePath(sizes.map((k) => [lx(k), ly(searchCost(k))]))} fill="none" stroke={C.accent} strokeWidth={2.2} />
          <path d={linePath(sizes.map((k) => [lx(k), ly(verifyCost(k))]))} fill="none" stroke={C.green} strokeWidth={2.2} />
          <text className="svg-label-mono" x={lx(70)} y={ly(searchCost(70)) - 8} style={{ fill: 'var(--accent)' }}>brute-force search ~2ⁿ</text>
          <text className="svg-label-mono" x={lx(60)} y={ly(verifyCost(60)) - 8} style={{ fill: 'var(--green)' }}>verify a certificate ~n</text>
          {[10, 50, 110].map((k) => (
            <text key={k} className="svg-label-mono" x={lx(k)} y={276} textAnchor="middle">n={k}</text>
          ))}
          {[0, 10, 20, 30].map((e) => (
            <text key={e} className="svg-label-mono" x={336} y={ly(10 ** e)} dy="0.32em" textAnchor="end">1e{e}</text>
          ))}
        </svg>
      }
      controls={
        <>
          <Slider label="Variables n" value={n} min={6} max={18} step={1} onChange={(v) => { setN(v); setAssign(Array(v).fill(false)); }} />
          <button className="btn btn-sm" onClick={() => { setSeed(seed + 1); setAssign(Array(n).fill(false)); }}>New random formula</button>
          <button className="btn btn-sm" onClick={() => search.found && setAssign(search.found)}>Reveal a solution (brute force)</button>
          <Readouts>
            <Readout label="Clauses satisfied" value={`${satisfied} / ${inst.clauses.length}`} hl />
            <Readout label="Verified?" value={ok ? 'Yes — certificate checks' : 'Not yet'} />
            <Readout label="Assignments brute force tried" value={`${search.tried.toLocaleString()} of ${(2 ** n).toLocaleString()}`} />
          </Readouts>
          <Note>Checking an assignment takes one pass over the clauses. Finding one, as far as anyone can prove, may take exponentially many tries. P = NP would mean the second curve can always be bent down to a polynomial.</Note>
        </>
      }
    />
  );
}
