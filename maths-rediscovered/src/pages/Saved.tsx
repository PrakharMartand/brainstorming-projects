import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { COMMUNITY_IDS } from '../content';
import { IconExternal, IconRefresh } from '../components/Icons';
import { ProposeModal } from '../components/ProposeModal';
import { SITE } from '../lib/config';
import { formatDate } from '../lib/format';
import { savedStore, useSaved } from '../lib/store';
import { fetchReviewStatuses, type ReviewStatus } from '../lib/submissions';
import type { FeedItem } from '../types';

const STAGES = ['Saved', 'Proposed', 'Approved', 'Merged'] as const;

function stageOf(proposed: boolean, s: ReviewStatus | undefined, merged: boolean): { idx: number; label: string; tone: string; bad?: boolean } {
  if (merged) return { idx: 3, label: 'In the archive', tone: 'badge-proven' };
  if (!proposed && (!s || s.state === 'not-found')) return { idx: 0, label: 'Private', tone: 'badge-neutral' };
  switch (s?.state) {
    case 'in-review':
      return { idx: 1, label: 'In review', tone: 'badge-info' };
    case 'approved':
      return { idx: 2, label: 'Approved · PR open', tone: 'badge-partial' };
    case 'merged':
      return { idx: 3, label: 'Merged · deploying', tone: 'badge-proven' };
    case 'declined':
      return { idx: 1, label: 'Declined', tone: 'badge-open', bad: true };
    default:
      return { idx: 1, label: 'Awaiting issue', tone: 'badge-neutral' };
  }
}

export function Saved() {
  const saved = useSaved();
  const entries = useMemo(() => Object.values(saved).sort((a, b) => b.savedAt.localeCompare(a.savedAt)), [saved]);
  const [statuses, setStatuses] = useState<Record<string, ReviewStatus>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposing, setProposing] = useState<FeedItem | null>(null);

  const ids = entries.map((e) => e.item.id).join(',');
  const refresh = useCallback(
    async (force = false) => {
      if (!ids) return;
      setLoading(true);
      setError(null);
      try {
        setStatuses(await fetchReviewStatuses(ids.split(','), force));
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [ids],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <div className="container" style={{ paddingBottom: 60 }}>
      <section style={{ padding: '44px 0 24px' }}>
        <div className="eyebrow">Your library · stored on this device</div>
        <h1 style={{ fontSize: 'clamp(34px, 4.4vw, 52px)', margin: '10px 0 12px' }}>Saved findings</h1>
        <p className="lede">
          Everything you bookmark from the daily feed lives here. Propose a finding and you can follow it through review
          until it is merged into the public archive.
        </p>
      </section>

      {entries.length === 0 ? (
        <div className="empty">
          Nothing saved yet. Bookmark findings from <Link to="/">today's feed</Link>.
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '0 0 8px', gap: 12, flexWrap: 'wrap' }}>
            <span className="muted" style={{ fontSize: 13 }}>
              {entries.length} saved · review status from{' '}
              <a href={`${SITE.repoUrl}/issues?q=label%3A${SITE.submissionLabel}`} target="_blank" rel="noreferrer">GitHub</a>
              {error && <span style={{ color: 'var(--accent)' }}> · {error}</span>}
            </span>
            <button className="btn btn-sm" onClick={() => refresh(true)} disabled={loading}>
              <IconRefresh /> {loading ? 'Checking…' : 'Check status'}
            </button>
          </div>
          <table className="review-table">
            <thead>
              <tr>
                <th>Finding</th>
                <th style={{ width: 210 }}>Review progress</th>
                <th style={{ width: 230 }} />
              </tr>
            </thead>
            <tbody>
              {entries.map(({ item, savedAt, proposedAt }) => {
                const s = statuses[item.id];
                const stage = stageOf(Boolean(proposedAt), s, COMMUNITY_IDS.has(item.id));
                return (
                  <tr key={item.id}>
                    <td className="title-cell">
                      <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
                      <div>
                        {item.source} · saved {formatDate(savedAt)}
                        {proposedAt && <> · proposed {formatDate(proposedAt)}</>}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${stage.tone}`}>{stage.label}</span>
                      <div className="steps-track" style={{ marginTop: 10 }} aria-label={`Stage ${stage.idx + 1} of 4`}>
                        {STAGES.map((name, n) => (
                          <span key={name} title={name} className={n <= stage.idx ? (stage.bad && n === stage.idx ? 'bad' : 'on') : undefined} />
                        ))}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {s?.issueUrl ? (
                          <a className="btn btn-sm" href={s.issueUrl} target="_blank" rel="noreferrer">
                            Issue #{s.issue} <IconExternal size={11} />
                          </a>
                        ) : (
                          stage.idx === 0 || (s?.state === 'not-found' && !COMMUNITY_IDS.has(item.id)) ? (
                            <button className="btn btn-sm" onClick={() => setProposing(item)}>
                              {proposedAt ? 'Propose again' : 'Propose'}
                            </button>
                          ) : null
                        )}
                        <button className="btn btn-ghost btn-sm" onClick={() => savedStore.remove(item.id)} aria-label={`Remove ${item.title}`}>
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
      {proposing && <ProposeModal item={proposing} onClose={() => setProposing(null)} />}
    </div>
  );
}
