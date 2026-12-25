import { Link } from 'react-router-dom';
import { SITE } from '../lib/config';

export function About() {
  return (
    <div className="wrap about">
      <header className="page-head">
        <h1>How it works</h1>
        <p>Two things live here: a small collection of theorems, each written to the same standard, and a daily delivery of new mathematics from the people making it.</p>
      </header>

      <section>
        <h2>The objects</h2>
        <p>Each object is computed in your browser from the theorem’s own equations, then lit like a plaster cast. The saddle really is the payoff of a penalty kick. The mobile really balances. White is the setting; red is always what the theorem asserts. Every object has one dial, and moving it recomputes the shape.</p>
        <p>The idea is borrowed. In the 1880s, publishers in Germany sold sets of plaster surfaces to universities so that students could learn geometry with their hands.</p>
      </section>

      <section>
        <h2>The daily findings</h2>
        <p>A job runs every morning, scheduled for 06:20 UTC. It reads Quanta Magazine’s mathematics and computer-science coverage, Terence Tao’s blog, Hugging Face’s daily papers and the newest arXiv submissions in optimisation, probability, statistics, learning theory, game theory, complexity and mathematical finance.</p>
        <p>It ranks what it finds, drops anything already shown that week, and labels each item with how it was vetted. Preprints are marked as not yet peer-reviewed. Summaries are the source’s own words, shortened to fit.</p>
      </section>

      <section>
        <h2>Adding to the archive</h2>
        <p>Saving a finding keeps it in your browser. Proposing it opens a review request labelled <code>{SITE.submissionLabel}</code> on GitHub. A maintainer checks the source and adds the <code>{SITE.approvedLabel}</code> label, which opens a pull request; merging that publishes the entry under <Link to="/archive">Added by readers</Link>. Your <Link to="/saved">Saved</Link> page follows each step.</p>
      </section>

      <section>
        <h2>Standards</h2>
        <p>Every claim in an entry points to a source you can check. Proofs are complete where they fit; where they do not, the key step is written out and the full argument is linked. Open problems are labelled open. If you find a mistake, <a href={`${SITE.repoUrl}/issues`} target="_blank" rel="noreferrer">open an issue</a>.</p>
      </section>
    </div>
  );
}
