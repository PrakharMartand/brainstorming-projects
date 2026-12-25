import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { COMMUNITY_IDS } from '../content';
import { IconExternal, IconRefresh } from '../components/Icons';
import { ProposeModal } from '../components/ProposeModal';
import { MathText } from '../components/Prose';
import { roomOfFinding } from '../content/rooms';
import { formatDate } from '../lib/format';
import { savedStore, useSaved } from '../lib/store';
import { roomVars } from '../lib/wall';
import { fetchReviewStatuses, type ReviewStatus } from '../lib/submissions';
import type { FeedItem } from '../types';

const STAGES = ['Saved', 'Proposed', 'Approved', 'In the archive'] as const;

function stageOf(proposed: boolean, s: ReviewStatus | undefined, merged: boolean): { idx: number; label: string; bad?: boolean } {
  if (merged) return { idx: 3, label: 'In the archive' };
  if (!proposed && (!s || s.state === 'not-found')) return { idx: 0, label: 'Saved, private' };
  switch (s?.state) {
    case 'in-review':
      return { idx: 1, label: 'In review' };
    case 'approved':
      return { idx: 2, label: 'Approved, being added' };
    case 'merged':
      return { idx: 3, label: 'Added, publishing soon' };
    case 'declined':
      return { idx: 1, label: 'Declined', bad: true };
    default:
      return { idx: 1, label: 'Waiting to be filed' };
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
    <div className="wrap saved">
      <header className="page-head">
        <h1>Saved</h1>
        <p>Findings you kept, stored in this browser only. Propose one and its progress shows here until it joins the archive.</p>
      </header>

      {entries.length === 0 ? (
        <p className="empty">Nothing saved yet. Press Save on any of <Link to="/">today’s findings</Link> and it will be here when you come back.</p>
      ) : (
        <>
          <div className="saved-bar">
            <span>{error ? `Review status is unavailable: ${error}` : 'Review status comes from GitHub.'}</span>
            <button className="btn" onClick={() => refresh(true)} disabled={loading}><IconRefresh size={16} /> {loading ? 'Checking…' : 'Check again'}</button>
          </div>
          <ul className="saved-list">
            {entries.map(({ item, savedAt, proposedAt }) => {
              const s = statuses[item.id];
              const stage = stageOf(Boolean(proposedAt), s, COMMUNITY_IDS.has(item.id));
              const canPropose = !s?.issueUrl && (stage.idx === 0 || (s?.state === 'not-found' && !COMMUNITY_IDS.has(item.id)));
              return (
                <li key={item.id} style={roomVars(roomOfFinding(item))}>
                  <div>
                    <h2><a href={item.url} target="_blank" rel="noreferrer"><MathText text={item.title} /></a></h2>
                    <p>{item.source}, saved {formatDate(savedAt)}{proposedAt && `, proposed ${formatDate(proposedAt)}`}</p>
                  </div>
                  <ol className={stage.bad ? 'stages bad' : 'stages'} aria-label={`Status: ${stage.label}`}>
                    {STAGES.map((name, n) => (
                      <li key={name} className={n <= stage.idx ? 'on' : undefined}>{n === stage.idx ? stage.label : name}</li>
                    ))}
                  </ol>
                  <div className="saved-do">
                    {s?.issueUrl && <a className="btn" href={s.issueUrl} target="_blank" rel="noreferrer">Review thread <IconExternal size={14} /></a>}
                    {canPropose && <button className="btn btn-ink" onClick={() => setProposing(item)}>{proposedAt ? 'Propose again' : 'Propose'}</button>}
                    <button className="btn btn-quiet" onClick={() => savedStore.remove(item.id)} aria-label={`Remove ${item.title}`}>Remove</button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {proposing && <ProposeModal item={proposing} onClose={() => setProposing(null)} />}
    </div>
  );
}
