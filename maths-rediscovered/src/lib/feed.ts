import { useEffect, useState } from 'react';
import bundled from '../../content/daily/feed.json';
import type { DailyFeed } from '../types';
import { SITE } from './config';

const BUNDLED = bundled as DailyFeed;

/**
 * Returns the bundled feed immediately, then swaps in the copy on the default
 * branch if it is newer (the daily job may have run after the last deploy).
 */
export function useDailyFeed(): { feed: DailyFeed; live: boolean } {
  const [state, setState] = useState({ feed: BUNDLED, live: false });
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(SITE.liveFeedUrl, { signal: ctrl.signal, cache: 'no-cache' })
      .then((r) => (r.ok ? (r.json() as Promise<DailyFeed>) : null))
      .then((remote) => {
        if (remote?.days?.length && remote.generatedAt > BUNDLED.generatedAt) setState({ feed: remote, live: true });
      })
      .catch(() => {
        /* offline or blocked: bundled copy is fine */
      });
    return () => ctrl.abort();
  }, []);
  return state;
}
