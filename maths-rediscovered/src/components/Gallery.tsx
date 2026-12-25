import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { THEOREMS } from '../content';
import { OBJECTS } from '../content/objects';
import { ROOMS, roomOf } from '../content/rooms';
import { clearWall, paintWall, reducedMotion } from '../lib/wall';
import type { Procession } from '../three/engine';
import { IconArrow } from './Icons';
import { loadEngine } from './ObjectView';
import { InlineProse } from './Prose';

const N = THEOREMS.length;
const mod = (i: number) => ((i % N) + N) % N;

/**
 * The whole collection on plinths in one curved line. Drag, swipe, use the
 * arrows, or click an object to bring it forward; the walls change colour as
 * you pass from room to room.
 */
export function Gallery({ start }: { start: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [front, setFront] = useState(start);
  const [state, setState] = useState<'loading' | 'live' | 'still'>('loading');
  const nav = useNavigate();
  const go = useRef<(to: number) => void>((to) => setFront(mod(to)));
  const target = useRef(start);

  useEffect(() => {
    const el = canvas.current!;
    let show: Procession | null = null;
    let raf = 0, gone = false, seen = true;
    let at = start - (reducedMotion() ? 0 : 1.6);
    let sway = 0, swayTo = 0;
    let shown = -1;

    const render = () => {
      if (!show || !seen) return;
      show.draw(el, at, sway);
      const i = mod(Math.round(at));
      paintWall(show.wallCss(), roomOf(THEOREMS[i]).ink);
      if (i !== shown) setFront((shown = i));
    };
    let last = 0, slow = 0, sharp = 1;
    const step = (now: number) => {
      raf = 0;
      // Ease by elapsed time, not by frame, so slow machines arrive just as soon.
      const gap = last ? now - last : 16;
      const k = 1 - Math.exp(-Math.min(gap, 250) / 150);
      last = now;
      // Several slow frames in a row: draw fewer pixels from here on.
      slow = gap > 42 && gap < 1000 ? slow + 1 : 0;
      if (slow > 5 && sharp > 0.5) { sharp *= 0.7; slow = 0; fit(); }
      const d = target.current - at, s = swayTo - sway;
      if (reducedMotion()) at = target.current;
      else at += d * k;
      sway += s * k;
      if (Math.abs(target.current - at) < 0.0015) at = target.current;
      render();
      if (at !== target.current || Math.abs(s) > 0.1 || drag) wake();
      else last = 0;
    };
    const wake = () => { raf ||= requestAnimationFrame(step); };
    go.current = (to) => {
      // Take the short way round the loop.
      const cur = target.current;
      target.current = cur + (((to - cur) % N) + N * 1.5) % N - N / 2;
      if (!show) setFront(mod(to));
      wake();
    };

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, el.clientWidth > 1100 ? 1.75 : 2) * sharp;
      const w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr);
      if (w && h && (el.width !== w || el.height !== h)) { el.width = w; el.height = h; render(); }
    };
    const size = new ResizeObserver(fit);
    size.observe(el);
    const sight = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); });
    sight.observe(el);

    let drag: { x: number; from: number; moved: number } | null = null;
    const pt = (e: PointerEvent): [number, number] => {
      const r = el.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)];
    };
    const down = (e: PointerEvent) => { drag = { x: e.clientX, from: target.current, moved: 0 }; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (drag) {
        const dx = e.clientX - drag.x;
        drag.moved = Math.max(drag.moved, Math.abs(dx));
        target.current = drag.from - dx / Math.min(300, el.clientWidth * 0.5);
        wake();
      } else if (e.pointerType === 'mouse' && show) {
        const [x, y] = pt(e);
        swayTo = reducedMotion() ? 0 : x * 14;
        el.style.cursor = show.pick(x, y) >= 0 ? 'pointer' : 'grab';
        wake();
      }
    };
    const up = (e: PointerEvent) => {
      if (!drag) return;
      const tap = drag.moved < 6;
      drag = null;
      target.current = Math.round(target.current);
      if (tap && show) {
        const hit = show.pick(...pt(e));
        if (hit >= 0 && hit === mod(target.current)) nav(`/t/${THEOREMS[hit].slug}`);
        else if (hit >= 0) go.current(hit);
      }
      wake();
    };
    const cancel = () => { drag = null; target.current = Math.round(target.current); wake(); };
    let wheelLock = 0;
    const wheel = (e: WheelEvent) => {
      // Only sideways scrolling moves the line; vertical scrolling still scrolls the page.
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (performance.now() < wheelLock || Math.abs(e.deltaX) < 12) return;
      wheelLock = performance.now() + 260;
      target.current = Math.round(target.current) + Math.sign(e.deltaX);
      wake();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', cancel);
    el.addEventListener('wheel', wheel, { passive: false });

    void loadEngine().then((m) => {
      if (gone) return;
      if (!m) return setState('still');
      show = new m.Procession(THEOREMS.map((t) => ({ viz: t.viz, dial: OBJECTS[t.viz].dial.rest, yaw: OBJECTS[t.viz].yaw, wall: roomOf(t).wall })));
      setState('live');
      wake();
    });
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      size.disconnect();
      sight.disconnect();
      show?.dispose();
      clearWall();
    };
  }, [start, nav]);

  const t = THEOREMS[front];
  const room = roomOf(t);
  useEffect(() => { if (state !== 'live') paintWall(room.wall, room.ink); }, [room, state]);
  const move = useCallback((d: number) => go.current(Math.round(target.current) + d), []);

  return (
    <section
      className="gallery"
      aria-label="The collection, twenty objects"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') move(1);
        if (e.key === 'ArrowLeft') move(-1);
      }}
    >
      <canvas ref={canvas} aria-hidden="true" />
      {state !== 'live' && <img className="gallery-still" src={`${import.meta.env.BASE_URL}objects/${t.viz}.webp`} alt="" />}
      <h1>The theorems that run AI, markets and chess, cast as objects</h1>
      <div className="gallery-label">
        <div aria-live="polite">
          <h2><Link to={`/t/${t.slug}`}>{t.title}</Link></h2>
          <p><InlineProse text={t.oneLiner} /></p>
        </div>
        <div className="gallery-moves">
          <button className="round" onClick={() => move(-1)} aria-label="Previous object"><IconArrow dir="left" size={20} /></button>
          <button className="round" onClick={() => move(1)} aria-label="Next object"><IconArrow size={20} /></button>
          <Link className="btn btn-wall" to={`/t/${t.slug}`}>Open this theorem</Link>
        </div>
      </div>
      <nav className="gallery-map" aria-label="Rooms">
        {ROOMS.map((r) => {
          const members = THEOREMS.map((x, i) => [x, i] as const).filter(([x]) => roomOf(x).id === r.id);
          return (
            <div key={r.id} style={{ flexGrow: members.length }} className={r.id === room.id ? 'here' : undefined}>
              <span>{r.name}</span>
              <div>
                {members.map(([x, i]) => (
                  <button key={x.slug} aria-label={x.title} title={x.title} aria-current={i === front || undefined} onClick={() => go.current(i)} />
                ))}
              </div>
            </div>
          );
        })}
      </nav>
    </section>
  );
}
