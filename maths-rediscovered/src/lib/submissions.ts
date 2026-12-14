import type { FeedItem } from '../types';
import { SITE } from './config';

/** Marker embedded in every submission so status can be matched back to a feed item. */
export const marker = (id: string) => `mr-id:${id}`;

export function submissionPayload(item: FeedItem) {
  return {
    id: item.id,
    title: item.title,
    summary: item.summary.slice(0, 900),
    url: item.url,
    source: item.source,
    sourceKind: item.sourceKind,
    authors: item.authors.slice(0, 8),
    published: item.published,
    domains: item.domains,
    tags: item.tags.slice(0, 8),
  };
}

/** Prefilled GitHub issue-form URL (fallback when no submission endpoint is configured). */
export function githubFormUrl(item: FeedItem): string {
  const p = new URLSearchParams({
    template: SITE.issueTemplate,
    title: `[Archive] ${item.title}`.slice(0, 240),
    labels: SITE.submissionLabel,
    payload: JSON.stringify(submissionPayload(item), null, 2), // the form renders it as a json block
    marker: marker(item.id),
  });
  return `${SITE.repoUrl}/issues/new?${p.toString()}`;
}

/** Files the proposal through the optional endpoint. Returns the created issue number. */
export async function submitViaEndpoint(item: FeedItem): Promise<number> {
  if (!SITE.submitEndpoint) throw new Error('No submission endpoint configured');
  const res = await fetch(SITE.submitEndpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(submissionPayload(item)),
  });
  if (!res.ok) throw new Error(`Submission failed (${res.status})`);
  const data = (await res.json()) as { issue?: number };
  if (!data.issue) throw new Error('Submission endpoint did not return an issue number');
  return data.issue;
}

export type ReviewState = 'not-found' | 'in-review' | 'approved' | 'merged' | 'declined';

export interface ReviewStatus {
  state: ReviewState;
  issue?: number;
  issueUrl?: string;
  updatedAt?: string;
}

interface GhIssue {
  number: number;
  html_url: string;
  state: 'open' | 'closed';
  state_reason?: string | null;
  body?: string | null;
  updated_at: string;
  labels: { name: string }[];
  pull_request?: unknown;
}

const CACHE_KEY = 'mr.review-cache.v1';
const TTL_MS = 3 * 60 * 1000;

/**
 * One unauthenticated REST call lists every archive submission (public repo,
 * 60 requests/hour/IP), cached for a few minutes in sessionStorage.
 */
async function listSubmissions(force = false): Promise<GhIssue[]> {
  if (!force) {
    try {
      const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? 'null') as { at: number; issues: GhIssue[] } | null;
      if (cached && Date.now() - cached.at < TTL_MS) return cached.issues;
    } catch {
      /* ignore */
    }
  }
  const url = `${SITE.apiBase}/issues?labels=${encodeURIComponent(SITE.submissionLabel)}&state=all&per_page=100&sort=updated`;
  const res = await fetch(url, { headers: { accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(res.status === 403 ? 'GitHub rate limit reached — try again shortly.' : `GitHub API error ${res.status}`);
  const issues = ((await res.json()) as GhIssue[]).filter((i) => !i.pull_request);
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), issues }));
  } catch {
    /* ignore */
  }
  return issues;
}

export function classify(issue: GhIssue): ReviewState {
  const labels = issue.labels.map((l) => l.name);
  if (issue.state === 'closed') return issue.state_reason === 'not_planned' || labels.includes('declined') ? 'declined' : 'merged';
  if (labels.includes(SITE.approvedLabel)) return 'approved';
  return 'in-review';
}

export async function fetchReviewStatuses(ids: string[], force = false): Promise<Record<string, ReviewStatus>> {
  const issues = await listSubmissions(force);
  const out: Record<string, ReviewStatus> = {};
  for (const id of ids) {
    const hit = issues.find((i) => (i.body ?? '').includes(marker(id)) || (i.body ?? '').includes(`"id": "${id}"`));
    out[id] = hit
      ? { state: classify(hit), issue: hit.number, issueUrl: hit.html_url, updatedAt: hit.updated_at }
      : { state: 'not-found' };
  }
  return out;
}
