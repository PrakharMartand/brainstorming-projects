import { Children, useEffect, useRef, useState, type ReactNode } from 'react';
import { reducedMotion } from '../lib/wall';
import { IconArrow } from './Icons';

/**
 * Slabs standing in a shallow curve. It is an ordinary horizontal scroller
 * (swipe, trackpad, Tab and arrow keys all work); each slab is only angled
 * according to where it currently stands.
 */
export function Rail({ children, label, resetKey }: { children: ReactNode; label: string; resetKey?: string }) {
  const box = useRef<HTMLUListElement>(null);
  const [ends, setEnds] = useState({ start: true, end: false });

  useEffect(() => {
    const el = box.current!;
    let raf = 0;
    const flat = reducedMotion();
    const pose = () => {
      raf = 0;
      const mid = el.scrollLeft + el.clientWidth / 2;
      if (!flat)
        for (const li of el.children as HTMLCollectionOf<HTMLElement>) {
          const t = (li.offsetLeft + li.offsetWidth / 2 - mid) / Math.max(el.clientWidth, 700);
          li.style.setProperty('--t', String(Math.max(-1, Math.min(1, t)).toFixed(3)));
        }
      setEnds({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    };
    const ask = () => { raf ||= requestAnimationFrame(pose); };
    el.scrollLeft = 0;
    pose();
    el.addEventListener('scroll', ask, { passive: true });
    const size = new ResizeObserver(ask);
    size.observe(el);
    return () => { cancelAnimationFrame(raf); el.removeEventListener('scroll', ask); size.disconnect(); };
  }, [resetKey]);

  const by = (d: number) => {
    const el = box.current!;
    const [a, b] = el.children as HTMLCollectionOf<HTMLElement>;
    const step = a && b ? b.offsetLeft - a.offsetLeft : el.clientWidth;
    el.scrollBy({ left: d * step * Math.max(1, Math.floor(el.clientWidth / step) - 1), behavior: reducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <div className="rail">
      <ul ref={box} aria-label={label} tabIndex={0}>
        {Children.map(children, (c) => <li>{c}</li>)}
      </ul>
      <div className="rail-moves">
        <button className="round" onClick={() => by(-1)} disabled={ends.start} aria-label="Scroll back"><IconArrow dir="left" size={20} /></button>
        <button className="round" onClick={() => by(1)} disabled={ends.end} aria-label="Scroll on"><IconArrow size={20} /></button>
      </div>
    </div>
  );
}
