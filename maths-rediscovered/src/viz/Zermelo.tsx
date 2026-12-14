import { useMemo, useState } from 'react';
import { C, Note, Readout, Readouts, Segmented, VizLayout } from './kit';

type Cell = 'X' | 'O' | null;
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

function winner(b: Cell[]): Cell | 'draw' | null {
  for (const [a, c, d] of LINES) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  return b.every(Boolean) ? 'draw' : null;
}
const toMove = (b: Cell[]): 'X' | 'O' => (b.filter(Boolean).length % 2 === 0 ? 'X' : 'O');

/** Plain minimax (backward induction): value for X, +1 win, 0 draw, −1 loss. Counts nodes. */
function minimax(b: Cell[], counter: { n: number }): number {
  counter.n++;
  const w = winner(b);
  if (w === 'X') return 1;
  if (w === 'O') return -1;
  if (w === 'draw') return 0;
  const p = toMove(b);
  let best = p === 'X' ? -2 : 2;
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = p;
    const v = minimax(b, counter);
    b[i] = null;
    best = p === 'X' ? Math.max(best, v) : Math.min(best, v);
  }
  return best;
}

/** Same value, but branches that cannot change the result are pruned. */
function alphabeta(b: Cell[], alpha: number, beta: number, counter: { n: number }): number {
  counter.n++;
  const w = winner(b);
  if (w === 'X') return 1;
  if (w === 'O') return -1;
  if (w === 'draw') return 0;
  const p = toMove(b);
  for (let i = 0; i < 9; i++) {
    if (b[i]) continue;
    b[i] = p;
    const v = alphabeta(b, alpha, beta, counter);
    b[i] = null;
    if (p === 'X') alpha = Math.max(alpha, v);
    else beta = Math.min(beta, v);
    if (alpha >= beta) break;
  }
  return p === 'X' ? alpha : beta;
}

const LABEL: Record<number, string> = { 1: 'X wins', 0: 'Draw', [-1]: 'O wins' };

export default function Zermelo() {
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [human, setHuman] = useState<'X' | 'O'>('X');

  const analysis = useMemo(() => {
    const b = [...board];
    const c1 = { n: 0 }, c2 = { n: 0 };
    const value = minimax(b, c1);
    alphabeta(b, -2, 2, c2);
    const moves = b.map((cell, i) => {
      if (cell || winner(board)) return null;
      const nb = [...board];
      nb[i] = toMove(board);
      return minimax(nb, { n: 0 });
    });
    return { value, nodes: c1.n, pruned: c2.n, moves };
  }, [board]);

  const w = winner(board);
  const side = toMove(board);

  const play = (i: number) => {
    if (board[i] || w || side !== human) return;
    const nb = [...board];
    nb[i] = human;
    // engine replies with an optimal move (backward induction)
    if (!winner(nb)) {
      const ai = toMove(nb);
      let bestI = -1, bestV = ai === 'X' ? -2 : 2;
      for (let j = 0; j < 9; j++) {
        if (nb[j]) continue;
        nb[j] = ai;
        const v = minimax(nb, { n: 0 });
        nb[j] = null;
        if (ai === 'X' ? v > bestV : v < bestV) { bestV = v; bestI = j; }
      }
      nb[bestI] = ai;
    }
    setBoard(nb);
  };

  const reset = (h: 'X' | 'O') => {
    setHuman(h);
    const b: Cell[] = Array(9).fill(null);
    if (h === 'O') b[4] = 'X';
    setBoard(b);
  };

  const S = 92;
  return (
    <VizLayout
      stage={
        <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <svg viewBox={`0 0 ${S * 3} ${S * 3}`} style={{ width: 300, maxWidth: '100%' }} role="grid" aria-label="Tic-tac-toe board with move values">
            {board.map((cell, i) => {
              const x = (i % 3) * S, y = Math.floor(i / 3) * S;
              const v = analysis.moves[i];
              const good = v !== null && (side === 'X' ? v === analysis.value : v === analysis.value);
              const tone = v === null ? C.card : v === 1 ? C.blueSoft : v === -1 ? C.accentSoft : C.paper2;
              return (
                <g key={i} onClick={() => play(i)} style={{ cursor: !cell && !w && side === human ? 'pointer' : 'default' }} role="gridcell" aria-label={cell ?? `empty, ${v !== null ? LABEL[v] : ''}`}>
                  <rect x={x + 2} y={y + 2} width={S - 4} height={S - 4} rx={6} fill={cell ? C.card : tone} stroke={good && side === human ? C.ink : C.ruleStrong} strokeWidth={good && side === human ? 1.5 : 1} />
                  {cell && (
                    <text x={x + S / 2} y={y + S / 2} dy="0.35em" textAnchor="middle" style={{ fontFamily: 'var(--serif)', fontSize: 46, fill: cell === 'X' ? 'var(--blue)' : 'var(--accent)' }}>{cell}</text>
                  )}
                  {!cell && v !== null && (
                    <text x={x + S / 2} y={y + S / 2} dy="0.35em" textAnchor="middle" className="svg-label-mono" style={{ fontSize: 10 }}>{LABEL[v]}</text>
                  )}
                </g>
              );
            })}
          </svg>
          <div style={{ flex: 1, minWidth: 200, fontSize: 14 }}>
            <div className="eyebrow">Position status</div>
            <p style={{ fontFamily: 'var(--serif)', fontSize: 20, margin: '6px 0 12px' }}>
              {w ? (w === 'draw' ? 'Game drawn.' : `${w} has won.`) : <>Perfect play from here: <strong>{LABEL[analysis.value]}</strong></>}
            </p>
            <p className="viz-note">
              Each empty square shows the outcome if the side to move plays there and both sides then play perfectly —
              computed by backward induction over every continuation. Squares outlined in ink preserve the best
              achievable outcome.
            </p>
          </div>
        </div>
      }
      controls={
        <>
          <Segmented label="You play" value={human} options={[{ value: 'X', label: 'X (first)' }, { value: 'O', label: 'O (second)' }]} onChange={reset} />
          <button className="btn btn-sm" onClick={() => reset(human)}>New game</button>
          <Readouts>
            <Readout label="Value of position" value={LABEL[analysis.value]} hl />
            <Readout label="Nodes: full minimax" value={analysis.nodes.toLocaleString()} />
            <Readout label="Nodes: alpha-beta" value={analysis.pruned.toLocaleString()} />
            <Readout label="Saved by pruning" value={`${(100 * (1 - analysis.pruned / analysis.nodes)).toFixed(1)}%`} />
          </Readouts>
          <Note>Zermelo: every finite two-player game of perfect information has a determined value. Tic-tac-toe's is a draw; chess has one too — we just cannot compute it, so engines approximate it with evaluation functions and pruning.</Note>
        </>
      }
    />
  );
}
