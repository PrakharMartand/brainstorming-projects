import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Corridor } from '../components/Corridor';
import { Gallery } from '../components/Gallery';
import { ProposeModal } from '../components/ProposeModal';
import { Rail } from '../components/Rail';
import { Slab } from '../components/Slab';
import { COMMUNITY_IDS, THEOREMS, theoremOfTheDay } from '../content';
import { useDailyFeed } from '../lib/feed';
import { formatDate } from '../lib/format';
import type { FeedItem } from '../types';

const START = THEOREMS.indexOf(theoremOfTheDay());

export function Home() {
  const { feed } = useDailyFeed();
  const [picked, setPicked] = useState<string | null>(null);
  const [proposing, setProposing] = useState<FeedItem | null>(null);
  const day = feed.days.find((d) => d.date === picked) ?? feed.days[0];
  const today = new Date().toISOString().slice(0, 10);
  const long = (iso: string) => formatDate(iso, { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <>
      <Gallery start={START} />

      <section className="found" aria-labelledby="h-found">
        <div className="wrap found-head">
          <div>
            <h2 id="h-found">{day?.date === today ? 'Found today' : `Found on ${day ? long(day.date) : 'the last run'}`}</h2>
            <p>New results from arXiv, Quanta, Terence Tao’s blog and Hugging Face, collected every morning.</p>
          </div>
          <div className="days" role="group" aria-label="Choose a day">
            {feed.days.map((d) => (
              <button key={d.date} aria-pressed={d === day} onClick={() => setPicked(d.date)} aria-label={`${long(d.date)}, ${d.items.length} findings`}>
                <span>{formatDate(d.date, { weekday: 'short' })}</span>
                <b>{formatDate(d.date, { day: 'numeric' })}</b>
              </button>
            ))}
          </div>
        </div>
        {day ? (
          <Rail label={`Findings, ${long(day.date)}`} resetKey={day.date}>
            {day.items.map((item) => (
              <Slab key={item.id} item={item} onSaved={setProposing} inArchive={COMMUNITY_IDS.has(item.id)} />
            ))}
          </Rail>
        ) : (
          <p className="wrap empty">The first collection has not run yet. Check back after 06:20 UTC.</p>
        )}
      </section>

      <Corridor />

      <section className="wrap loop" aria-labelledby="h-loop">
        <h2 id="h-loop">From your bookmark to the archive</h2>
        <ol>
          <li><b>Save</b> a finding. It is kept in this browser, no account needed.</li>
          <li><b>Propose</b> it. A review request opens on the project’s GitHub page.</li>
          <li><b>A maintainer checks</b> the source and approves or declines it.</li>
          <li><b>It joins the archive</b> for everyone. Follow each step on your <Link to="/saved">Saved</Link> page.</li>
        </ol>
      </section>
      {proposing && <ProposeModal item={proposing} onClose={() => setProposing(null)} />}
    </>
  );
}
