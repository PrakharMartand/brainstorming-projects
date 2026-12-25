import { Suspense, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { IconArrow, IconExternal } from '../components/Icons';
import { Layers } from '../components/Layers';
import { ObjectView } from '../components/ObjectView';
import { InlineProse, Prose, Tex } from '../components/Prose';
import { VideoCard } from '../components/VideoCard';
import { BY_SLUG, THEOREMS } from '../content';
import { OBJECTS } from '../content/objects';
import { roomOf } from '../content/rooms';
import { reducedMotion, roomVars, useWall } from '../lib/wall';
import type { Theorem } from '../types';
import { VIZ } from '../viz';
import { NotFound } from './NotFound';

const SECTIONS = [
  ['statement', 'Statement'],
  ['try', 'Try it'],
  ['proof', 'Proof'],
  ['machines', 'Inside AI'],
  ['uses', 'Uses'],
  ['story', 'Story'],
  ['sources', 'Sources'],
] as const;

/** The section whose top last passed under the sticky bars. */
function useActive(key: string | undefined) {
  const [active, setActive] = useState<string>(SECTIONS[0][0]);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      let cur: string = SECTIONS[0][0];
      for (const [id] of SECTIONS) if ((document.getElementById(id)?.getBoundingClientRect().top ?? 1e9) <= 170) cur = id;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = SECTIONS[SECTIONS.length - 1][0];
      setActive(cur);
    };
    const ask = () => { raf ||= requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', ask, { passive: true });
    return () => { window.removeEventListener('scroll', ask); cancelAnimationFrame(raf); };
  }, [key]);
  return active;
}

export function TheoremPage() {
  const { slug } = useParams();
  const t = slug ? BY_SLUG.get(slug) : undefined;
  // Keyed so the object, its dial and the live diagram all reset between theorems.
  return t ? <Entry key={t.slug} t={t} /> : <NotFound />;
}

function Entry({ t }: { t: Theorem }) {
  const room = roomOf(t);
  const info = OBJECTS[t.viz];
  const [dial, setDial] = useState(info.dial.rest);
  const active = useActive(t.slug);
  useWall(room);

  useEffect(() => {
    document.title = `${t.title} — Maths Rediscovered`;
    return () => { document.title = 'Maths Rediscovered'; };
  }, [t]);

  const i = THEOREMS.indexOf(t);
  const next = THEOREMS[(i + 1) % THEOREMS.length];
  const Viz = VIZ[t.viz];
  const related = t.related.map((s) => BY_SLUG.get(s)).filter((r): r is Theorem => Boolean(r));

  return (
    <article style={roomVars(room)}>
      <header className="entry-wall">
        <div className="wrap">
          <div className="entry-title">
            <p><Link to={`/archive?room=${room.id}`}>{room.name}</Link>{t.status === 'open' && ' · open problem'}</p>
            <h1>{t.title}</h1>
            <p className="lead"><InlineProse text={t.oneLiner} /></p>
            <dl>
              <div><dt>{t.status === 'open' ? 'Posed' : 'Proved'}</dt><dd>{t.yearLabel ?? t.year}</dd></div>
              <div><dt>{t.status === 'open' ? 'Posed by' : 'Credited to'}</dt><dd>{t.authors.join(', ')}</dd></div>
              {t.aka && <div><dt>Also called</dt><dd>{t.aka.join(', ')}</dd></div>}
            </dl>
          </div>
          <figure className="entry-object">
            <ObjectView viz={t.viz} dial={dial} name={t.title} handle zoom={1.1} />
            <figcaption>
              <label htmlFor="object-dial">
                <span>{info.dial.label}</span>
                <output>{info.dial.read(dial)}</output>
              </label>
              <input id="object-dial" type="range" min={info.dial.min} max={info.dial.max} step={info.dial.step} value={dial} onChange={(e) => setDial(Number(e.target.value))} />
              <p>{info.caption}</p>
            </figcaption>
          </figure>
        </div>
      </header>

      <nav className="entry-nav" aria-label="On this page">
        <div className="wrap">
          {SECTIONS.map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={active === id || undefined}
              onClick={(e) => {
                // The router owns the URL hash, so scroll rather than navigate.
                e.preventDefault();
                document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
              }}
            >
              {label}
            </a>
          ))}
        </div>
      </nav>

      <section id="statement" className="wrap part statement-part" aria-labelledby="h-statement">
        <h2 id="h-statement" className="visually-hidden">Statement</h2>
        <div className="statement">
          <Tex tex={t.statement} display />
        </div>
        <div className="two">
          <Prose text={t.intuition} />
          {t.statementNote && <aside><h3>The fine print</h3><Prose text={t.statementNote} /></aside>}
        </div>
      </section>

      <section id="try" className="part part-soft" aria-labelledby="h-try">
        <div className="wrap">
          <h2 id="h-try">Try it</h2>
          <div className="viz">
            <Suspense fallback={<div className="viz-wait">Loading the diagram…</div>}><Viz /></Suspense>
          </div>
          <div className="viz-caption"><Prose text={t.vizCaption} /></div>
        </div>
      </section>

      <section id="proof" className="wrap part" aria-labelledby="h-proof">
        <h2 id="h-proof">{t.status === 'open' ? 'What has been proved' : 'Proof'}</h2>
        <div className="lead"><Prose text={t.proof.approach} /></div>
        <ol className="proof">
          {t.proof.steps.map((s) => (
            <li key={s.title}>
              <h3><InlineProse text={s.title} /></h3>
              <Prose text={s.body} />
            </li>
          ))}
        </ol>
        {t.proof.remark && <aside className="remark"><Prose text={t.proof.remark} /></aside>}
      </section>

      <section id="machines" className="part part-wall" aria-labelledby="h-machines">
        <div className="wrap">
          <h2 id="h-machines">Inside AI systems</h2>
          <div className="lead"><Prose text={t.inAI.summary} /></div>
          <Layers stages={t.inAI.pipeline} />
          {t.inAI.code && (
            <details className="code">
              <summary>{t.inAI.code.caption}</summary>
              <pre tabIndex={0}><code>{t.inAI.code.source.trim()}</code></pre>
            </details>
          )}
        </div>
      </section>

      <section id="uses" className="wrap part" aria-labelledby="h-uses">
        <h2 id="h-uses">Where it is used</h2>
        <ul className="uses">
          {t.uses.map((u) => (
            <li key={u.area}><h3>{u.area}</h3><Prose text={u.detail} /></li>
          ))}
        </ul>
      </section>

      <section id="story" className="part part-soft" aria-labelledby="h-story">
        <div className="wrap">
          <h2 id="h-story">Story</h2>
          <div className="two two-even">
            <Prose text={t.history.summary} />
            <ol className="timeline">
              {t.history.timeline.map((e) => (
                <li key={e.year + e.event}><b>{e.year}</b><span><InlineProse text={e.event} /></span></li>
              ))}
            </ol>
          </div>
          <h3 className="videos-head">Watch it explained</h3>
          <div className="videos">{t.videos.map((v) => <VideoCard key={v.id} video={v} />)}</div>
        </div>
      </section>

      <section id="sources" className="wrap part" aria-labelledby="h-sources">
        <h2 id="h-sources">Sources</h2>
        <ul className="refs">
          {t.references.map((r) => (
            <li key={r.url}><a href={r.url} target="_blank" rel="noreferrer">{r.label} <IconExternal size={13} /></a></li>
          ))}
        </ul>
      </section>

      {related.length > 0 && (
        <section className="wrap part related" aria-labelledby="h-related">
          <h2 id="h-related">Close by</h2>
          <ul>
            {related.map((r) => (
              <li key={r.slug} style={roomVars(roomOf(r))}>
                <Link to={`/t/${r.slug}`}><ObjectView viz={r.viz} name={r.title} /><b>{r.title}</b></Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link className="entry-next" to={`/t/${next.slug}`} style={roomVars(roomOf(next))}>
        <span className="wrap"><span>Next in the collection</span><b>{next.title} <IconArrow size={30} /></b></span>
      </Link>
    </article>
  );
}
