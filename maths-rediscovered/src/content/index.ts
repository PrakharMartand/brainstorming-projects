import type { CommunityEntry, Theorem } from '../types';

const modules = import.meta.glob<{ default: Theorem }>('./theorems/*.ts', { eager: true });

export const THEOREMS: Theorem[] = Object.values(modules)
  .map((m) => m.default)
  .sort((a, b) => a.catalog.localeCompare(b.catalog));

export const BY_SLUG = new Map(THEOREMS.map((t) => [t.slug, t]));

const community = import.meta.glob<{ default: CommunityEntry }>('../../content/community/*.json', { eager: true });

export const COMMUNITY: CommunityEntry[] = Object.values(community)
  .map((m) => m.default)
  .sort((a, b) => b.addedAt.localeCompare(a.addedAt));

export const COMMUNITY_IDS = new Set(COMMUNITY.map((c) => c.id));

/** Deterministic "theorem of the day" so every visitor sees the same pick. */
export function theoremOfTheDay(date = new Date()): Theorem {
  const day = Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000);
  return THEOREMS[day % THEOREMS.length];
}
