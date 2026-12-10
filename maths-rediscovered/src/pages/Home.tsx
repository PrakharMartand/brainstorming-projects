import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { COMMUNITY, COMMUNITY_IDS, THEOREMS, theoremOfTheDay } from '../content';
import { FindingCard } from '../components/FindingCard';
import { ProposeModal } from '../components/ProposeModal';
import { InlineProse } from '../components/Prose';
import { IconArrow } from '../components/Icons';
import { DOMAINS, STATUS } from '../lib/domains';
import { useDailyFeed } from '../lib/feed';
import { formatDate, relativeDay } from '../lib/format';
import type { Domain, FeedItem } from '../types';

export function Home() {
  const { feed, live } = useDailyFeed();
  const [filter, setFilter] = useState<Domain | 'all'>('all');
  const [proposing, setProposing] = useState<FeedItem | null>(null);
  const totd = theoremOfTheDay();

  const totalItems = feed.days.reduce((n, d) => n + d.items.length, 0);
  const presentDomains = useMemo(() => {
    const s = new Set<Domain>();
    feed.days.forEach((d) => d.items.forEach((i) => i.domains.forEach((x) => s.add(x))));
    return (Object.keys(DOMAINS) as Domain[]).filter((d) => s.has(d));
  }, [feed]);

  const days = feed.days
    .map((d) => ({ ...d, items: filter === 'all' ? d.items : d.items.filter((i) => i.domains.includes(filter)) }))
    .filter((d) => d.items.length > 0);

  return (
    <>
      <div className="container">
        <section className="hero">
          <div>
            <div className="eyebrow">Daily edition · {formatDate(new Date().toISOString(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
            <h1>
              The mathematics <em>actually running</em> today's machines.
            </h1>
            <p className="lede">
              New results from the research community every morning, and a permanent archive of the theorems behind
              language models, trading systems and game engines — with proofs, history and diagrams you can play with.
            </p>
          </div>
          <div>
            <div className="hero-stats">
              <div>
                <strong>{THEOREMS.length}</strong>
                <span>catalogued theorems</span>
              </div>
              <div>
                <strong>{totalItems}</strong>
                <span>findings this week</span>
              </div>
              <div>
                <strong>{COMMUNITY.length}</strong>
                <span>community additions</span>
              </div>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="home-grid">
            <div>
              <div className="section-head">
                <div>
                  <h2>Today's findings</h2>
                  <p>
                    Collected each morning from peer-reviewed journalism, research blogs and the arXiv, then ranked for
                    relevance to AI, markets and games. Save what you like; propose it for the archive.
                  </p>
                </div>
              </div>
              <div className="filters" role="group" aria-label="Filter findings by field">
                <button className="chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All fields</button>
                {presentDomains.map((d) => (
                  <button key={d} className="chip" aria-pressed={filter === d} onClick={() => setFilter(d)}>
                    {DOMAINS[d].label}
                  </button>
                ))}
              </div>
              <p className="muted" style={{ fontSize: 12.5, margin: '10px 0 22px' }}>
                Feed updated {formatDate(feed.generatedAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })} UTC
                {live && ' · live copy'} ·{' '}
                {feed.sources.filter((s) => s.ok).length}/{feed.sources.length} sources responding
              </p>

              {days.length === 0 ? (
                <div className="empty">Nothing in this field this week. Try another filter.</div>
              ) : (
                days.map((day) => (
                  <div className="day-group" key={day.date}>
                    <div className="day-label">
                      <h3>{relativeDay(day.date)}</h3>
                      <span className="catalog">{formatDate(day.date)}</span>
                    </div>
                    <div className="finding-list">
                      {day.items.map((item) => (
                        <FindingCard key={item.id} item={item} onSaved={setProposing} inArchive={COMMUNITY_IDS.has(item.id)} />
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <aside className="aside-sticky" aria-label="From the archive">
              <div className="aside-card">
                <div className="eyebrow">Theorem of the day · {totd.catalog}</div>
                <h3>
                  <Link to={`/t/${totd.slug}`} style={{ textDecoration: 'none' }}>{totd.title}</Link>
                </h3>
                <span className={`badge badge-${STATUS[totd.status].tone}`}>{STATUS[totd.status].label}</span>
                <p className="prose prose-sm" style={{ margin: '12px 0 14px' }}>
                  <InlineProse text={totd.oneLiner} />
                </p>
                <Link to={`/t/${totd.slug}`} className="btn btn-primary btn-sm">
                  Open entry & live diagram <IconArrow />
                </Link>
              </div>
              <div className="aside-card">
                <div className="eyebrow">Browse the catalogue</div>
                <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0' }}>
                  {THEOREMS.slice(0, 8).map((t) => (
                    <li key={t.slug} style={{ display: 'flex', gap: 10, padding: '6px 0', borderTop: '1px solid var(--rule)' }}>
                      <span className="catalog" style={{ minWidth: 52 }}>{t.catalog}</span>
                      <Link to={`/t/${t.slug}`} style={{ textDecoration: 'none', fontFamily: 'var(--serif)', fontSize: 15.5 }}>
                        {t.title}
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link to="/archive" className="btn btn-ghost btn-sm" style={{ marginTop: 10, paddingLeft: 0 }}>
                  All {THEOREMS.length} entries <IconArrow />
                </Link>
              </div>
            </aside>
          </div>
        </section>
      </div>
      {proposing && <ProposeModal item={proposing} onClose={() => setProposing(null)} />}
    </>
  );
}
