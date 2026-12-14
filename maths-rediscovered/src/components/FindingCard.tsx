import type { FeedItem } from '../types';
import { DOMAINS, SOURCE_KIND_LABEL } from '../lib/domains';
import { formatDate } from '../lib/format';
import { savedStore, useSaved } from '../lib/store';
import { IconBookmark, IconExternal } from './Icons';

export function FindingCard({ item, onSaved, inArchive }: { item: FeedItem; onSaved: (item: FeedItem) => void; inArchive: boolean }) {
  const saved = useSaved();
  const isSaved = Boolean(saved[item.id]);
  const kindTone = item.sourceKind === 'preprint' ? 'badge-partial' : item.sourceKind === 'journal' ? 'badge-proven' : item.sourceKind === 'journalism' || item.sourceKind === 'research-blog' ? 'badge-info' : 'badge-neutral';

  return (
    <article className="finding" aria-labelledby={`f-${item.id}`}>
      <div className="finding-meta">
        <span className="finding-source">{item.source}</span>
        <span className={`badge badge-plain ${kindTone}`}>{SOURCE_KIND_LABEL[item.sourceKind] ?? item.sourceKind}</span>
        <span>{formatDate(item.published)}</span>
        {inArchive && <span className="badge badge-proven">In archive</span>}
      </div>
      <h4 id={`f-${item.id}`}>
        <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
      </h4>
      <p>{item.summary.length > 360 ? `${item.summary.slice(0, 357).trimEnd()}…` : item.summary}</p>
      {item.authors.length > 0 && (
        <p className="muted" style={{ fontFamily: 'var(--sans)', fontSize: 13, marginTop: -4 }}>
          {item.authors.slice(0, 4).join(', ')}
          {item.authors.length > 4 && ` +${item.authors.length - 4}`}
        </p>
      )}
      <div className="finding-foot">
        <div className="finding-tags">
          {item.domains.map((d) => (
            <span className="tag" key={d}>{DOMAINS[d]?.label ?? d}</span>
          ))}
          {item.tags
            .filter((t) => !item.domains.some((d) => DOMAINS[d]?.label.toLowerCase() === t.toLowerCase()))
            .slice(0, 3)
            .map((t) => (
              <span className="tag" key={t}>#{t}</span>
            ))}
        </div>
        <div className="finding-actions">
          <a className="btn btn-ghost btn-sm" href={item.url} target="_blank" rel="noreferrer">
            Read <IconExternal size={12} />
          </a>
          <button
            className="btn btn-sm save-btn"
            aria-pressed={isSaved}
            onClick={() => {
              if (isSaved) {
                savedStore.remove(item.id);
              } else {
                savedStore.save(item);
                onSaved(item);
              }
            }}
          >
            <IconBookmark size={14} filled={isSaved} /> {isSaved ? 'Saved' : 'Save'}
          </button>
        </div>
      </div>
    </article>
  );
}
