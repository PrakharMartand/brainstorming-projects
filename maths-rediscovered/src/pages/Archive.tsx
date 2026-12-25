import { useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { IconExternal, IconSearch } from '../components/Icons';
import { ObjectView } from '../components/ObjectView';
import { InlineProse } from '../components/Prose';
import { Slab } from '../components/Slab';
import { COMMUNITY, THEOREMS } from '../content';
import { ROOMS, roomOf } from '../content/rooms';
import { SITE } from '../lib/config';
import { DOMAINS } from '../lib/domains';
import { reducedMotion, roomVars } from '../lib/wall';
import type { Theorem } from '../types';

const hay = new Map(
  THEOREMS.map((t) => [
    t.slug,
    [t.title, ...(t.aka ?? []), t.oneLiner, ...t.authors, roomOf(t).name, ...t.domains.map((d) => DOMAINS[d].label), ...t.uses.map((u) => u.area), t.inAI.summary].join(' ').toLowerCase(),
  ]),
);
const years = (t: Theorem) => t.yearLabel ?? String(t.year);

export function Archive() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const room = params.get('room');
  const list = params.get('view') === 'list';
  const input = useRef<HTMLInputElement>(null);

  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  const hits = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return THEOREMS.filter((t) => words.every((w) => hay.get(t.slug)!.includes(w)));
  }, [q]);

  useEffect(() => {
    if (!room) return;
    // After the layout's scroll-to-top on navigation.
    const id = requestAnimationFrame(() => document.getElementById(`room-${room}`)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' }));
    return () => cancelAnimationFrame(id);
  }, [room]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !(e.target as HTMLElement).closest('input, textarea')) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <>
      <header className="wrap page-head">
        <h1>The collection</h1>
        <p>In the 1880s, universities bought plaster models of mathematical surfaces so that students could turn a theorem over in their hands. These twenty are built the same way, from the equations themselves. Red marks what each theorem says.</p>
        <div className="tools">
          <label className="search">
            <span className="visually-hidden">Search the collection</span>
            <IconSearch size={18} />
            <input ref={input} id="collection-search" type="search" placeholder="Search theorems, people or uses" value={q} onChange={(e) => set('q', e.target.value || null)} />
          </label>
          <div className="switch" role="group" aria-label="View">
            <button aria-pressed={!list} onClick={() => set('view', null)}>Rooms</button>
            <button aria-pressed={list} onClick={() => set('view', 'list')}>List</button>
          </div>
        </div>
        <p className="visually-hidden" aria-live="polite">{hits.length} of {THEOREMS.length} shown</p>
      </header>

      {hits.length === 0 && <p className="wrap empty">Nothing in the collection matches “{q}”. Try a person, such as Shannon, or a use, such as trading.</p>}

      {list ? (
        <div className="wrap ledger">
          {hits.map((t) => (
            <Link key={t.slug} to={`/t/${t.slug}`} style={roomVars(roomOf(t))}>
              <i />
              <b>{t.title}</b>
              <span>{t.authors.slice(0, 2).join(', ')}{t.authors.length > 2 ? ' and others' : ''}</span>
              <span>{years(t)}{t.status === 'open' ? ', still open' : ''}</span>
            </Link>
          ))}
        </div>
      ) : (
        ROOMS.map((r) => {
          const here = hits.filter((t) => roomOf(t).id === r.id);
          if (!here.length) return null;
          return (
            <section key={r.id} id={`room-${r.id}`} className="room" style={roomVars(r)} aria-labelledby={`h-${r.id}`}>
              <div className="wrap">
                <div className="room-head">
                  <h2 id={`h-${r.id}`}>{r.name}</h2>
                  <p>{r.blurb}</p>
                </div>
                <ul className={`shelf shelf-${here.length}`}>
                  {here.map((t) => (
                    <li key={t.slug}>
                      <Link to={`/t/${t.slug}`}>
                        <ObjectView viz={t.viz} name={t.title} />
                        <h3>{t.title}</h3>
                        <p><InlineProse text={t.oneLiner} /></p>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          );
        })
      )}

      <section className="wrap community" id="community" aria-labelledby="h-community">
        <h2 id="h-community">Added by readers</h2>
        <p>
          Findings that readers proposed and a maintainer approved. <a href={`${SITE.repoUrl}/issues?q=label%3A${SITE.submissionLabel}`} target="_blank" rel="noreferrer">See what is waiting for review <IconExternal size={14} /></a>
        </p>
        {COMMUNITY.length === 0 ? (
          <p className="empty">None yet. Save something from <Link to="/">today’s findings</Link> and propose it to be the first.</p>
        ) : (
          <div className="slab-grid">
            {COMMUNITY.map((c) => (
              <Slab key={c.id} item={c} foot={<a className="slab-btn" href={`${SITE.repoUrl}/issues/${c.issue}`} target="_blank" rel="noreferrer">Review thread</a>} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
