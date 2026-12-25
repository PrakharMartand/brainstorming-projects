import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { FeedItem } from '../types';
import { SITE } from '../lib/config';
import { savedStore } from '../lib/store';
import { githubFormUrl, submitViaEndpoint } from '../lib/submissions';
import { IconGithub } from './Icons';
import { MathText } from './Prose';

/**
 * Shown after a reader saves a finding. Saving is local and instant; proposing
 * files a review issue so a maintainer can merge it into the public archive.
 */
export function ProposeModal({ item, onClose }: { item: FeedItem; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<null | { issue?: number }>(null);
  const firstBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    firstBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function propose() {
    setError(null);
    if (SITE.submitEndpoint) {
      setBusy(true);
      try {
        const issue = await submitViaEndpoint(item);
        savedStore.markProposed(item.id, 'endpoint', issue);
        setDone({ issue });
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    } else {
      window.open(githubFormUrl(item), '_blank', 'noopener');
      savedStore.markProposed(item.id, 'github-form');
      setDone({});
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="propose-title">
        <header>
          <h2 id="propose-title">{done ? (done.issue ? 'Proposal filed' : 'One step left') : 'Saved. Add it to the archive too?'}</h2>
        </header>
        <div className="modal-body">
          {done ? (
            <>
              <p>
                {done.issue ? (
                  <>Review issue <a href={`${SITE.repoUrl}/issues/${done.issue}`} target="_blank" rel="noreferrer">#{done.issue}</a> was opened for the maintainers.</>
                ) : (
                  <>A pre-filled review issue opened in a new tab. Press <strong>Create</strong> there to file it.</>
                )}
              </p>
              <p>You can follow its review status any time from <Link to="/saved" onClick={onClose}>Saved</Link>. Once it is approved and merged it appears in the archive for everyone.</p>
            </>
          ) : (
            <>
              <p>
                <strong><MathText text={item.title} /></strong> is kept in this browser. You can also propose it for everyone:
              </p>
              <ol>
                <li>A review request opens on the project’s GitHub page.</li>
                <li>A maintainer checks the source.</li>
                <li>Once approved, it joins the archive.</li>
              </ol>
              {!SITE.submitEndpoint && (
                <p className="muted">You will need a GitHub account: the form opens there, already filled in.</p>
              )}
              {error && <p style={{ color: 'var(--accent)' }}>{error}</p>}
            </>
          )}
        </div>
        <footer>
          {done ? (
            <button ref={firstBtn} className="btn btn-ink" onClick={onClose}>Done</button>
          ) : (
            <>
              <button ref={firstBtn} className="btn btn-quiet" onClick={onClose}>Keep it private</button>
              <button className="btn btn-ink" onClick={propose} disabled={busy}>
                <IconGithub size={14} /> {busy ? 'Filing…' : 'Propose it'}
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}
