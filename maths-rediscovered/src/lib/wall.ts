import { useEffect } from 'react';
import type { Room } from '../content/rooms';

/** Paints the header (and anything using --wall) in a room's colour. */
export function paintWall(wall: string, ink: string) {
  const s = document.documentElement.style;
  s.setProperty('--wall', wall);
  s.setProperty('--on-wall', ink);
}

export function clearWall() {
  const s = document.documentElement.style;
  s.removeProperty('--wall');
  s.removeProperty('--on-wall');
}

export function useWall(room: Room | null | undefined) {
  useEffect(() => {
    if (room) paintWall(room.wall, room.ink);
    else clearWall();
    return clearWall;
  }, [room]);
}

/** Inline custom properties for an element that belongs to a room. */
export const roomVars = (r: Room) =>
  ({ '--wall': r.wall, '--on-wall': r.ink, '--room-l': r.onLight, '--room-d': r.onDark }) as React.CSSProperties;

export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
