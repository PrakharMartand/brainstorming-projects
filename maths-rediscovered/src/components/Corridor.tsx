import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { THEOREMS } from '../content';
import { ROOMS, roomOf } from '../content/rooms';
import { reducedMotion } from '../lib/wall';

const W = 1200, H = 560, EYE = 250;
const DEPTH = 0.75; // each room is this much smaller than the one before
type Q = [number, number][];
const poly = (q: Q) => q.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/** Mixes a hex colour toward black (t < 0) or white (t > 0). */
function shade(hex: string, t: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(t < 0 ? c * (1 + t) : c + (255 - c) * t));
  return `rgb(${ch.join(',')})`;
}

/**
 * The seven rooms seen through their open doors, drawn in true one-point
 * perspective. The last door is the open problem: shut.
 */
export function Corridor() {
  const [look, setLook] = useState(0);
  const [hot, setHot] = useState<string | null>(null);
  const box = useRef<SVGSVGElement>(null);
  const nav = useNavigate();

  const plane = (i: number) => {
    const s = DEPTH ** i;
    const cx = W / 2 + look * 90 * (1 - s);
    return { s, cx, l: cx - 640 * s, r: cx + 640 * s, t: EYE - 270 * s, b: EYE + 330 * s };
  };
  const door = (i: number) => {
    const p = plane(i);
    return { l: p.cx - 318 * p.s, r: p.cx + 318 * p.s, t: EYE - 186 * p.s, b: p.b };
  };

  return (
    <section className="corridor" aria-labelledby="h-rooms">
      <div className="wrap">
        <h2 id="h-rooms">Seven rooms</h2>
        <p>The collection is arranged by the question each theorem answers. The last door is still shut.</p>
      </div>
      <svg
        ref={box}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse' || reducedMotion()) return;
          const r = box.current!.getBoundingClientRect();
          setLook(-(((e.clientX - r.left) / r.width) * 2 - 1));
        }}
        onPointerLeave={() => setHot(null)}
      >
        {ROOMS.map((room, i) => {
          const a = plane(i), b = plane(i + 1), d = door(i + 1);
          const through = i ? door(i) : null;
          const lift = hot === room.id ? 0.1 : 0;
          const last = i === ROOMS.length - 1;
          return (
            <g key={room.id} clipPath={through ? `url(#door-${i})` : undefined} onPointerEnter={() => setHot(room.id)} onClick={() => nav(`/archive?room=${room.id}`)}>
              {through && (
                <clipPath id={`door-${i}`}>
                  <polygon points={poly([[through.l, through.t], [through.r, through.t], [through.r, through.b], [through.l, through.b]])} />
                </clipPath>
              )}
              <polygon points={poly([[a.l, a.t], [a.r, a.t], [b.r, b.t], [b.l, b.t]])} fill={shade(room.wall, 0.16 + lift)} />
              <polygon points={poly([[a.l, a.b], [a.r, a.b], [b.r, b.b], [b.l, b.b]])} fill={shade(room.wall, -0.3 + lift)} />
              <polygon points={poly([[a.l, a.t], [b.l, b.t], [b.l, b.b], [a.l, a.b]])} fill={shade(room.wall, -0.12 + lift)} />
              <polygon points={poly([[a.r, a.t], [b.r, b.t], [b.r, b.b], [a.r, a.b]])} fill={shade(room.wall, -0.22 + lift)} />
              <rect x={b.l} y={b.t} width={b.r - b.l} height={b.b - b.t} fill={shade(room.wall, lift)} />
              {/* light spilling through the next doorway */}
              <polygon points={poly([[d.l, d.b], [d.r, d.b], [d.r + 46 * b.s, d.b + 44 * b.s], [d.l + 10 * b.s, d.b + 44 * b.s]])} fill={shade(ROOMS[Math.min(i + 1, 6)].wall, 0.25)} opacity={last ? 0 : 0.5} />
              {i === 0 && ([['bayes', -1], ['markov', 1]] as const).map(([viz, side]) => (
                <image key={viz} href={`${import.meta.env.BASE_URL}objects/${viz}.webp`} width={250} height={250} x={a.cx + side * 428 - 125} y={H - 292} />
              ))}
              {last && (
                <g>
                  <rect x={d.l} y={d.t} width={d.r - d.l} height={d.b - d.t} fill="#ff3d14" />
                  <line x1={(d.l + d.r) / 2} x2={(d.l + d.r) / 2} y1={d.t} y2={d.b} stroke="#23212b" strokeWidth={1.5} />
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <ul className="wrap corridor-list">
        {ROOMS.map((r) => {
          const n = THEOREMS.filter((t) => roomOf(t).id === r.id).length;
          return (
            <li key={r.id} onPointerEnter={() => setHot(r.id)} onPointerLeave={() => setHot(null)} className={hot === r.id ? 'hot' : undefined}>
              <Link to={`/archive?room=${r.id}`}>
                <i style={{ background: r.wall }} />
                <b>{r.name}</b>
                <span>{n === 1 ? '1 object' : `${n} objects`}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
