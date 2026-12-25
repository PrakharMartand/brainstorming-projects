import { useEffect, useRef, useState } from 'react';
import { OBJECTS } from '../content/objects';
import { roomOf } from '../content/rooms';
import { reducedMotion } from '../lib/wall';
import type { VizKey } from '../types';

type Engine = typeof import('../three/engine');
let engine: Promise<Engine | null> | null = null;
export const loadEngine = () =>
  (engine ??= import('../three/engine').then((e) => (e.webglAvailable() ? e : null)).catch(() => null));

/* Draw requests from every view share one frame, with a time budget so a page
   full of objects keeps scrolling smoothly on slow machines. */
const queue = new Set<() => void>();
let raf = 0;
function pump() {
  raf = 0;
  const t0 = performance.now();
  for (const job of queue) {
    queue.delete(job);
    job();
    if (performance.now() - t0 > 12) break;
  }
  if (queue.size) raf = requestAnimationFrame(pump);
}
function enqueue(job: () => void) {
  queue.add(job);
  raf ||= requestAnimationFrame(pump);
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/**
 * A theorem's 3D object. By default it turns as it passes up the screen, the
 * way a sculpture does when you walk by; with `handle` it can be picked up and
 * turned by drag or arrow keys. A pre-rendered picture stands in until WebGL
 * is ready, and stays if WebGL is unavailable.
 */
export function ObjectView({ viz, dial, handle = false, name, zoom }: { viz: VizKey; dial?: number; handle?: boolean; name: string; zoom?: number }) {
  const info = OBJECTS[viz];
  const wall = roomOf({ viz }).wall;
  const canvas = useRef<HTMLCanvasElement>(null);
  const view = useRef({ yaw: 0, pitch: 0, seen: false, dial: dial ?? info.dial.rest });
  const redraw = useRef<() => void>(() => {});
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = canvas.current!;
    const st = view.current;
    let api: Engine | null = null;
    let gone = false;
    let spin = 0;

    const job = () => {
      if (!api || gone || !st.seen) return;
      let yaw = info.yaw + st.yaw;
      if (!handle && !reducedMotion()) {
        const r = el.getBoundingClientRect();
        yaw += ((r.top + r.height / 2) / window.innerHeight - 0.5) * 46;
      }
      api.drawObject(el, { viz, dial: st.dial, yaw, pitch: clamp(info.pitch + st.pitch, 3, 80), wall, zoom });
      setLive(true);
    };
    const ask = () => enqueue(job);
    redraw.current = ask;

    const size = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr);
      if (w && h && (el.width !== w || el.height !== h)) {
        el.width = w;
        el.height = h;
        // Resizing clears the canvas, so redraw before the next paint rather than queueing.
        job();
      }
    });
    size.observe(el);

    const sight = new IntersectionObserver(([e]) => {
      st.seen = e.isIntersecting;
      if (!st.seen) return;
      void loadEngine().then((m) => {
        if (gone) return;
        api = m;
        ask();
      });
    }, { rootMargin: '160px' });
    sight.observe(el);

    const onScroll = () => st.seen && ask();
    if (!handle) window.addEventListener('scroll', onScroll, { passive: true });

    /* Handling: drag with a little momentum, or arrow keys. */
    let drag: { x: number; y: number; id: number } | null = null;
    let vel = 0;
    const coast = () => {
      vel *= 0.93;
      st.yaw += vel;
      job();
      spin = Math.abs(vel) > 0.05 ? requestAnimationFrame(coast) : 0;
    };
    const down = (e: PointerEvent) => {
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      vel = 0;
      cancelAnimationFrame(spin);
      el.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      vel = (e.clientX - drag.x) * 0.45;
      st.yaw += vel;
      st.pitch = clamp(st.pitch + (e.clientY - drag.y) * 0.25, -40, 50);
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      ask();
    };
    const up = () => {
      if (drag && !reducedMotion()) spin = requestAnimationFrame(coast);
      drag = null;
    };
    const key = (e: KeyboardEvent) => {
      const d = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
      if (!d) return;
      e.preventDefault();
      st.yaw += d[0];
      st.pitch = clamp(st.pitch + d[1], -40, 50);
      ask();
    };
    if (handle) {
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('keydown', key);
      if (!reducedMotion()) {
        // Turn into place once, which shows it is a solid thing you can move.
        const t0 = performance.now();
        const enter = (t: number) => {
          const k = Math.min(1, (t - t0) / 1500);
          st.yaw = -75 * (1 - k) ** 3;
          job();
          if (k < 1 && !drag) spin = requestAnimationFrame(enter);
        };
        void loadEngine().then(() => !gone && (spin = requestAnimationFrame(enter)));
      }
    }

    return () => {
      gone = true;
      queue.delete(job);
      cancelAnimationFrame(spin);
      size.disconnect();
      sight.disconnect();
      window.removeEventListener('scroll', onScroll);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('keydown', key);
    };
  }, [viz, handle, info, wall, zoom]);

  useEffect(() => {
    view.current.dial = dial ?? info.dial.rest;
    redraw.current();
  }, [dial, info]);

  return (
    <div className={`object${handle ? ' object-handle' : ''}`}>
      {!live && <img src={`${import.meta.env.BASE_URL}objects/${viz}.webp`} alt="" decoding="async" />}
      <canvas
        ref={canvas}
        {...(handle
          ? { tabIndex: 0, role: 'application', 'aria-roledescription': '3D object', 'aria-label': `${name}. ${info.caption} Drag, or use the arrow keys, to turn it.` }
          : { 'aria-hidden': true })}
      />
    </div>
  );
}
