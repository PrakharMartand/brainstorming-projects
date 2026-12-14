import { Suspense, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BY_SLUG, THEOREMS } from '../content';
import { IconArrow, IconExternal } from '../components/Icons';
import { InlineProse, Prose, Tex } from '../components/Prose';
import { VideoCard } from '../components/VideoCard';
import { DOMAINS, STATUS } from '../lib/domains';
import { VIZ } from '../viz';
import { NotFound } from './NotFound';

const SECTIONS = [
  ['overview', 'Statement'],
  ['live', 'Live diagram'],
  ['videos', 'Video explainers'],
  ['history', 'History'],
  ['uses', 'Where it is used'],
  ['proof', 'Proof'],
  ['in-ai', 'Inside AI systems'],
  ['references', 'References'],
] as const;

/** The active section is the last one whose top has passed a reading line below the sticky header. */
function useActiveSection(ids: readonly string[], key: string | undefined) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = 140;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      // At the very bottom, the last section is active even if it is short.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = ids[ids.length - 1];
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [ids, key]);
  return active;
}

const ids = SECTIONS.map(([id]) => id);

export function TheoremPage() {
  const { slug } = useParams();
  const t = slug ? BY_SLUG.get(slug) : undefined;
  const active = useActiveSection(ids, slug);

  useEffect(() => {
    if (t) document.title = `${t.title} — Maths Rediscovered`;
    return () => {
      document.title = 'Maths Rediscovered — An Archive of Working Theorems';
    };
  }, [t]);

  if (!t) return <NotFound />;

  const i = THEOREMS.indexOf(t);
  const prev = THEOREMS[(i - 1 + THEOREMS.length) % THEOREMS.length];
  const next = THEOREMS[(i + 1) % THEOREMS.length];
  const Viz = VIZ[t.viz];
  const st = STATUS[t.status];

  return (
    <article className="container">
      <header className="entry-head">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link to="/archive">Archive</Link>
          <span aria-hidden>/</span>
          <Link to={`/archive?field=${t.domains[0]}`}>{DOMAINS[t.domains[0]].label}</Link>
          <span aria-hidden>/</span>
          <span className="catalog">{t.catalog}</span>
        </nav>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <span className="catalog">{t.catalog}</span>
          <span className={`badge badge-${st.tone}`}>{st.label}</span>
        </div>
        <h1>{t.title}</h1>
        {t.aka && <div className="entry-aka">Also known as {t.aka.join(', ')}</div>}
        <p className="lede"><InlineProse text={t.oneLiner} /></p>
        <dl className="entry-facts">
          <div>
            <dt>{t.status === 'open' ? 'Posed' : 'Established'}</dt>
            <dd>{t.yearLabel ?? t.year}</dd>
          </div>
          <div>
            <dt>Credited to</dt>
            <dd>{t.authors.join(', ')}</dd>
          </div>
          <div>
            <dt>Fields</dt>
            <dd style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {t.domains.map((d) => (
                <Link key={d} className="tag" to={`/archive?field=${d}`}>{DOMAINS[d].label}</Link>
              ))}
            </dd>
          </div>
        </dl>
      </header>

      <div className="entry-layout">
        <nav className="toc" aria-label="On this page">
          <div className="eyebrow">On this page</div>
          <ol>
            {SECTIONS.map(([id, label], n) => (
              <li key={id}>
                <a href={`#${id}`} className={active === id ? 'active' : undefined} onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
                }}>
                  <span className="toc-num">{String(n + 1).padStart(2, '0')}</span>
                  {label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div>
          <section className="entry-section" id="overview" aria-labelledby="h-overview">
            <header><span className="num">01</span><h2 id="h-overview">Statement</h2></header>
            <div className="statement">
              <div className="eyebrow">{t.status === 'proven' ? 'Theorem' : t.status === 'open' ? 'Conjecture' : 'Statement'}</div>
              <Tex tex={t.statement} display />
              {t.statementNote && <div className="statement-note"><InlineProse text={t.statementNote} /></div>}
            </div>
            <h3 style={{ fontSize: 20, margin: '6px 0 10px' }}>Intuition</h3>
            <Prose text={t.intuition} />
          </section>

          <section className="entry-section" id="live" aria-labelledby="h-live">
            <header><span className="num">02</span><h2 id="h-live">Live diagram</h2></header>
            <div className="viz">
              <div className="viz-bar">
                <span className="viz-live">Live · computed in your browser</span>
                <span className="catalog">{t.catalog} / fig. 1</span>
              </div>
              <Suspense fallback={<div style={{ padding: 40 }} className="muted">Loading diagram…</div>}>
                <Viz />
              </Suspense>
              <div className="viz-caption"><InlineProse text={t.vizCaption} /></div>
            </div>
          </section>

          <section className="entry-section" id="videos" aria-labelledby="h-videos">
            <header><span className="num">03</span><h2 id="h-videos">Video explainers</h2></header>
            <div className="videos">
              {t.videos.map((v) => (
                <VideoCard key={v.id} video={v} />
              ))}
            </div>
          </section>

          <section className="entry-section" id="history" aria-labelledby="h-history">
            <header><span className="num">04</span><h2 id="h-history">History</h2></header>
            <Prose text={t.history.summary} />
            <ol className="timeline">
              {t.history.timeline.map((e) => (
                <li key={e.year + e.event}>
                  <span className="when">{e.year}</span>
                  <span className="what"><InlineProse text={e.event} /></span>
                </li>
              ))}
            </ol>
          </section>

          <section className="entry-section" id="uses" aria-labelledby="h-uses">
            <header><span className="num">05</span><h2 id="h-uses">Where it is used</h2></header>
            <ul className="uses">
              {t.uses.map((u) => (
                <li key={u.area}>
                  <h4>{u.area}</h4>
                  <Prose text={u.detail} />
                </li>
              ))}
            </ul>
          </section>

          <section className="entry-section" id="proof" aria-labelledby="h-proof">
            <header><span className="num">06</span><h2 id="h-proof">Proof</h2></header>
            <div className="proof">
              <div className="proof-approach"><Prose text={t.proof.approach} /></div>
              <ol className="proof-steps">
                {t.proof.steps.map((s, n) => (
                  <li key={s.title}>
                    <details className="proof-step" open={n < 2}>
                      <summary>{s.title}</summary>
                      <Prose text={s.body} />
                    </details>
                  </li>
                ))}
              </ol>
              {t.status !== 'open' && <div className="qed">∎</div>}
              {t.proof.remark && (
                <div className="remark"><Prose text={t.proof.remark} /></div>
              )}
            </div>
          </section>

          <section className="entry-section" id="in-ai" aria-labelledby="h-ai">
            <header><span className="num">07</span><h2 id="h-ai">Inside AI systems</h2></header>
            <Prose text={t.inAI.summary} />
            <ol className="pipeline">
              {t.inAI.pipeline.map((p, n) => (
                <li key={p.stage}>
                  <span className="dot">{n + 1}</span>
                  <span className="stage">{p.stage}</span>
                  <Prose text={p.detail} className="prose" />
                </li>
              ))}
            </ol>
            {t.inAI.code && (
              <figure className="code-block" style={{ margin: 0 }}>
                <header>
                  <span>{t.inAI.code.caption}</span>
                  <span className="catalog">{t.inAI.code.language}</span>
                </header>
                <pre><code>{t.inAI.code.source.trim()}</code></pre>
              </figure>
            )}
          </section>

          <section className="entry-section" id="references" aria-labelledby="h-refs">
            <header><span className="num">08</span><h2 id="h-refs">References</h2></header>
            <ol className="refs">
              {t.references.map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noreferrer">
                    {r.label} <IconExternal size={11} />
                  </a>
                  <span className="kind">{r.kind}</span>
                </li>
              ))}
            </ol>

            {t.related.length > 0 && (
              <>
                <h3 style={{ fontSize: 20, margin: '34px 0 12px' }}>Related entries</h3>
                <div className="related">
                  {t.related
                    .map((s) => BY_SLUG.get(s))
                    .filter(Boolean)
                    .map((r) => (
                      <Link key={r!.slug} to={`/t/${r!.slug}`}>
                        <span className="catalog">{r!.catalog}</span>
                        <strong>{r!.title}</strong>
                      </Link>
                    ))}
                </div>
              </>
            )}

            <nav className="entry-nav" aria-label="Adjacent entries">
              <Link to={`/t/${prev.slug}`}>
                <span className="catalog"><IconArrow dir="left" size={11} /> {prev.catalog}</span>
                <strong>{prev.title}</strong>
              </Link>
              <Link to={`/t/${next.slug}`} className="next">
                <span className="catalog">{next.catalog} <IconArrow size={11} /></span>
                <strong>{next.title}</strong>
              </Link>
            </nav>
          </section>
        </div>
      </div>
    </article>
  );
}
