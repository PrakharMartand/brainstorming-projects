import { useSyncExternalStore } from 'react';
import type { FeedItem } from '../types';

export interface SavedEntry {
  item: FeedItem;
  savedAt: string;
  /** Set once the visitor proposed it for the public archive. */
  proposedAt?: string;
  proposeMode?: 'endpoint' | 'github-form';
  issueNumber?: number;
}

const KEY = 'mr.saved.v1';
const listeners = new Set<() => void>();
let snapshot: Record<string, SavedEntry> = read();

function read(): Record<string, SavedEntry> {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    return raw ? (JSON.parse(raw) as Record<string, SavedEntry>) : {};
  } catch {
    return {};
  }
}

function write(next: Record<string, SavedEntry>) {
  snapshot = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or disabled: keep in memory */
  }
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      snapshot = read();
      listeners.forEach((l) => l());
    }
  });
}

export const savedStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  get: () => snapshot,
  save(item: FeedItem) {
    if (snapshot[item.id]) return;
    write({ ...snapshot, [item.id]: { item, savedAt: new Date().toISOString() } });
  },
  remove(id: string) {
    const next = { ...snapshot };
    delete next[id];
    write(next);
  },
  markProposed(id: string, mode: SavedEntry['proposeMode'], issueNumber?: number) {
    const cur = snapshot[id];
    if (!cur) return;
    write({ ...snapshot, [id]: { ...cur, proposedAt: new Date().toISOString(), proposeMode: mode, issueNumber } });
  },
};

export function useSaved() {
  return useSyncExternalStore(savedStore.subscribe, savedStore.get, savedStore.get);
}
