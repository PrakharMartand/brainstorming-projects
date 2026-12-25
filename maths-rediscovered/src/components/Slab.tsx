import type { ReactNode } from 'react';
import { roomOfFinding } from '../content/rooms';
import { SOURCE_KIND_LABEL } from '../lib/domains';
import { formatDate } from '../lib/format';
import { savedStore, useSaved } from '../lib/store';
import { roomVars } from '../lib/wall';
import type { CommunityEntry, FeedItem } from '../types';
import { IconBookmark, IconExternal } from './Icons';
import { MathText } from './Prose';

/** One finding, as a coloured block with real thickness. */
export function Slab({ item, onSaved, inArchive = false, foot }: { item: FeedItem | CommunityEntry; onSaved?: (i: FeedItem) => void; inArchive?: boolean; foot?: ReactNode }) {
  const saved = useSaved();
  const isSaved = Boolean(saved[item.id]);
  const room = roomOfFinding(item);
  return (
    <article className="slab" style={roomVars(room)}>
      <div className="slab-face">
        <header>
          <strong>{item.source === 'Hugging Face Daily Papers' ? 'Hugging Face' : item.source}</strong>
          <span>{SOURCE_KIND_LABEL[item.sourceKind] ?? item.sourceKind}</span>
        </header>
        <h3 className={item.title.length > 84 ? 'long' : undefined}>
          <a href={item.url} target="_blank" rel="noreferrer"><MathText text={item.title} /></a>
        </h3>
        <p><MathText text={item.summary} /></p>
        <footer>
          <span className="slab-by">
            {item.authors.length ? `${item.authors[0]}${item.authors.length > 1 ? ` and ${item.authors.length - 1} more` : ''}` : formatDate(item.published)}
          </span>
          {foot ?? (
            <>
              <a className="slab-btn" href={item.url} target="_blank" rel="noreferrer">Read <IconExternal size={14} /></a>
              <button
                className="slab-btn"
                aria-pressed={isSaved}
                onClick={() => {
                  if (isSaved) return savedStore.remove(item.id);
                  savedStore.save(item as FeedItem);
                  onSaved?.(item as FeedItem);
                }}
              >
                <IconBookmark size={15} filled={isSaved} /> {inArchive ? 'In archive' : isSaved ? 'Saved' : 'Save'}
              </button>
            </>
          )}
        </footer>
      </div>
    </article>
  );
}
