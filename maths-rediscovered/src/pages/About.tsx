import { Link } from 'react-router-dom';
import { SITE } from '../lib/config';

export function About() {
  return (
    <div className="container">
      <div className="about">
        <div className="eyebrow">About the archive</div>
        <h1>How Maths Rediscovered is put together</h1>
        <p className="lede">
          A small, carefully edited library rather than an endless feed: every catalogued theorem is written to the same
          standard, and every daily finding links straight to its primary source.
        </p>

        <h2>What an entry contains</h2>
        <ol className="flow">
          <li><div><strong>A formal statement and an intuition</strong>The theorem as a mathematician would state it, then in plain language.</div></li>
          <li><div><strong>A live diagram</strong>An interactive model computed in your browser — move the sliders and watch the theorem hold.</div></li>
          <li><div><strong>Video explainers</strong>Lectures and visual explanations from established educators, loaded only when you press play.</div></li>
          <li><div><strong>History and uses</strong>Who proved it, when, and where it shows up today — from LLM training to options desks and chess engines.</div></li>
          <li><div><strong>A proof</strong>Complete where it fits on a page; otherwise a faithful outline with the key estimate written out, and a pointer to the full argument.</div></li>
          <li><div><strong>Inside AI systems</strong>A step-by-step walk through the production pipeline where the result is doing real work, with a code sketch.</div></li>
          <li><div><strong>Primary references</strong>Original papers (DOI or arXiv), standard textbooks and lecture notes.</div></li>
        </ol>

        <h2>The daily findings</h2>
        <p className="prose">
          A scheduled job runs every morning (06:20 UTC). It reads Quanta Magazine's mathematics and computer-science
          coverage, Terence Tao's research blog, the Hugging Face daily-papers digest and the newest arXiv submissions in
          optimisation, probability, statistics, learning theory, game theory and mathematical finance. Items are scored
          for relevance to the archive's fields, de-duplicated against the past week, labelled with how they were vetted
          (journalism, research blog, or preprint not yet peer-reviewed) and published as a static JSON file. Nothing is
          paraphrased by a model: the summary you read is the source's own abstract or description.
        </p>

        <h2>From your bookmark to the public archive</h2>
        <ol className="flow">
          <li><div><strong>Save</strong>Bookmarking a finding stores it in your browser instantly — no account needed.</div></li>
          <li><div><strong>Propose</strong>Proposing files a review issue labelled <code>{SITE.submissionLabel}</code> on the project repository, carrying the finding's metadata.</div></li>
          <li><div><strong>Review</strong>A maintainer checks the source. Adding the <code>{SITE.approvedLabel}</code> label triggers a workflow that validates the payload and opens a pull request adding the entry.</div></li>
          <li><div><strong>Merge</strong>Merging the pull request closes the issue and redeploys the site; the entry appears under <Link to="/archive#community">Community additions</Link>, and your <Link to="/saved">Saved</Link> page shows it as merged.</div></li>
        </ol>

        <h2>Editorial standards</h2>
        <p className="prose">
          Claims in entries are tied to references a reader can check. Open problems are labelled as such and never
          presented as settled; results announced recently but still being digested by the community are marked
          partially resolved. Corrections are welcome as issues on{' '}
          <a href={SITE.repoUrl} target="_blank" rel="noreferrer">GitHub</a>.
        </p>
      </div>
    </div>
  );
}
