import { useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { COMMUNITY, THEOREMS } from '../content';
import { IconExternal, IconSearch } from '../components/Icons';
import { InlineProse } from '../components/Prose';
import { DOMAINS, DOMAIN_ORDER, SOURCE_KIND_LABEL, STATUS } from '../lib/domains';
import { formatDate } from '../lib/format';
import { SITE } from '../lib/config';
import type { Domain, Theorem } from '../types';

type Sort = 'catalog' | 'year-asc' | 'year-desc' | 'title';

function haystack(t: Theorem) {
  return [t.title, ...(t.aka ?? []), t.oneLiner, ...t.authors, ...t.domains.map((d) => DOMAINS[d].label), t.inAI.summary]
    .join(' ')
    .toLowerCase();
}

export function Archive() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const domain = (params.get('field') as Domain | null) ?? null;
  const status = params.get('status');
  const sort = (params.get('sort') as Sort | null) ?? 'catalog';
  const input = useRef<HTMLInputElement>(null);

  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const index = useMemo(() => THEOREMS.map((t) => ({ t, hay: haystack(t) })), []);

  const results = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = index
      .filter(({ t, hay }) => (!domain || t.domains.includes(domain)) && (!status || t.status === status) && terms.every((w) => hay.includes(w)))
      .map(({ t }) => t);
    const sorted = [...list];
    if (sort === 'year-asc') sorted.sort((a, b) => a.year - b.year);
    if (sort === 'year-desc') sorted.sort((a, b) => b.year - a.year);
    if (sort === 'title') sorted.sort((a, b) => a.title.localeCompare(b.title));
    return sorted;
  }, [index, q, domain, status, sort]);

  const counts = useMemo(() => {
    const c = {} as Record<Domain, number>;
    THEOREMS.forEach((t) => t.domains.forEach((d) => (c[d] = (c[d] ?? 0) + 1)));
    return c;
  }, []);

  return (
    <div className="container">
      <section style={{ padding: '44px 0 24px' }}>
        <div className="eyebrow">The catalogue</div>
        <h1 style={{ fontSize: 'clamp(34px, 4.4vw, 52px)', margin: '10px 0 12px' }}>Archive of working theorems</h1>
        <p className="lede">
          Every entry carries a formal statement, a readable proof, its history, how it is used inside today's AI and
          trading systems, a live diagram, video explainers and primary sources.
        </p>
      </section>

      <div className="archive-toolbar">
        <label className="search">
          <span className="visually-hidden">Search the archive</span>
          <IconSearch />
          <input
            ref={input}
            type="search"
            placeholder="Search theorems, people, uses…"
            value={q}
            onChange={(e) => set('q', e.target.value || null)}
          />
          {!q && <kbd>/</kbd>}
        </label>
        <div className="filters" role="group" aria-label="Filter by field">
          <button className="chip" aria-pressed={!domain} onClick={() => set('field', null)}>All</button>
          {DOMAIN_ORDER.filter((d) => counts[d]).map((d) => (
            <button key={d} className="chip" aria-pressed={domain === d} onClick={() => set('field', domain === d ? null : d)}>
              {DOMAINS[d].label} <span className="muted">{counts[d]}</span>
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <select className="select" aria-label="Status" value={status ?? ''} onChange={(e) => set('status', e.target.value || null)}>
            <option value="">Any status</option>
            {Object.entries(STATUS).map(([k, v]) => (
              <option key={k} value={k}>{v.label}</option>
            ))}
          </select>
          <select className="select" aria-label="Sort" value={sort} onChange={(e) => set('sort', e.target.value === 'catalog' ? null : e.target.value)}>
            <option value="catalog">Catalogue no.</option>
            <option value="year-asc">Oldest first</option>
            <option value="year-desc">Newest first</option>
            <option value="title">Title A–Z</option>
          </select>
        </div>
      </div>

      <p className="muted" style={{ fontSize: 13 }} aria-live="polite">
        {results.length} of {THEOREMS.length} entries
      </p>

      {results.length === 0 ? (
        <div className="empty" style={{ margin: '20px 0 60px' }}>No entries match. Clear a filter or try a broader term.</div>
      ) : (
        <ol className="catalog-list">
          {results.map((t) => (
            <li key={t.slug}>
              <Link to={`/t/${t.slug}`} className="catalog-row">
                <div>
                  <div className="catalog">{t.catalog}</div>
                  <span className={`badge badge-${STATUS[t.status].tone}`} style={{ marginTop: 8 }}>{STATUS[t.status].label}</span>
                </div>
                <div>
                  <h3>{t.title}</h3>
                  {t.aka && <div className="aka">also: {t.aka.join(' · ')}</div>}
                  <p><InlineProse text={t.oneLiner} /></p>
                </div>
                <div className="domains">
                  {t.domains.map((d) => (
                    <span className="tag" key={d}>{DOMAINS[d].label}</span>
                  ))}
                </div>
                <div className="year">
                  {t.yearLabel ?? t.year}
                  <small>{t.authors.slice(0, 2).join(', ')}{t.authors.length > 2 ? ' et al.' : ''}</small>
                </div>
              </Link>
            </li>
          ))}
        </ol>
      )}

      <section className="section" id="community">
        <div className="section-head">
          <div>
            <h2>Community additions</h2>
            <p>
              Findings proposed by readers from the daily feed, reviewed by a maintainer and merged through a pull
              request. Each links to its review thread.
            </p>
          </div>
          <a className="btn btn-sm" href={`${SITE.repoUrl}/issues?q=label%3A${SITE.submissionLabel}`} target="_blank" rel="noreferrer">
            Review queue <IconExternal size={12} />
          </a>
        </div>
        {COMMUNITY.length === 0 ? (
          <div className="empty">
            No community additions merged yet. Save a finding on the <Link to="/">home page</Link> and propose it — it
            lands here once approved.
          </div>
        ) : (
          <div className="finding-list">
            {COMMUNITY.map((c) => (
              <article className="finding" key={c.id}>
                <div className="finding-meta">
                  <span className="finding-source">{c.source}</span>
                  <span className="badge badge-plain badge-neutral">{SOURCE_KIND_LABEL[c.sourceKind] ?? c.sourceKind}</span>
                  <span>Added {formatDate(c.addedAt)}</span>
                  <a href={`${SITE.repoUrl}/issues/${c.issue}`} target="_blank" rel="noreferrer">Review #{c.issue}</a>
                </div>
                <h4><a href={c.url} target="_blank" rel="noreferrer">{c.title}</a></h4>
                <p>{c.summary}</p>
                <div className="finding-tags">
                  {c.domains.map((d) => (
                    <span className="tag" key={d}>{DOMAINS[d]?.label ?? d}</span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
