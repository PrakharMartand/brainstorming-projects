# Maths Rediscovered

An archive library of the theorems that quietly run modern AI, trading systems and game engines — plus a daily
feed of new, reliable mathematical findings that readers can save and propose for the archive.

## The idea

In the 1880s, universities bought sets of plaster models of mathematical surfaces so that students could turn a theorem
over in their hands. Every theorem here is a 3D object in that spirit, computed in the browser from its own equations.
Plaster is the setting; **red is always what the theorem asserts**. Each object has one dial, and moving it recomputes
the shape.

## The seven rooms

| Room | Theorems (and what the object is) |
| --- | --- |
| Chance | Bayes (blocks of probability), central limit theorem (a ridge becoming a bell), Hoeffding (a narrowing horn), Markov chains / PageRank (columns of time spent) |
| Information | Shannon source coding (a Huffman tree hung as a balanced mobile), KL divergence (the cost, point by point), softmax (the peak of score + temperature × entropy) |
| Learning | Universal approximation (steps fitting a surface), backpropagation (rods as thick as their gradient), gradient descent (a path down a valley) |
| Space | Eckart–Young (an egg and what survives of it), Johnson–Lindenstrauss (a cloud and its shadow), rotary position embedding (a double helix) |
| Strategy | Bellman (value as terrain), UCB (columns and masts), minimax (the saddle of a penalty kick), Zermelo (the three fates of chess) |
| Markets | Kelly (the ridge of best stakes), Itô and Black–Scholes (a price sheet unbending) |
| Limits | P versus NP, still open (a maze and its route) |

## Pages

- **Today** (`/`): the whole collection on plinths, which you drag through; the day's findings as coloured slabs, with
  the past week one click away; the rooms as a corridor of doorways.
- **Collection** (`/archive`): room by room, or as a list, with search.
- **A theorem** (`/t/<slug>`): the object with its dial, the formal statement and intuition, an interactive diagram, the
  proof, where it sits inside AI systems, uses, history and videos, and sources.
- **Saved** (`/saved`): your bookmarks and the review progress of anything you proposed.

## Where things live

| Path | What it holds |
| --- | --- |
| `src/content/theorems/*.ts` | The entries, typed by `src/types.ts` |
| `src/content/rooms.ts` | Rooms, their colours, and which room each theorem and finding belongs to |
| `src/content/objects.ts` | Each object's caption, dial and resting view |
| `src/three/models.ts` | The maths and geometry of all 20 objects |
| `src/three/engine.ts` | One shared WebGL renderer; draws only when something changes |
| `src/viz/` | The interactive 2D diagrams, one lazily loaded chunk each |
| `public/objects/` | Pre-rendered pictures shown while WebGL loads or where it is missing |

Adding a theorem is type-checked end to end: without a room, an object and a caption, the build fails.

## Daily findings

`scripts/fetch-daily.mjs` runs every morning at 06:20 UTC from
`.github/workflows/maths-rediscovered-site.yml`. It reads:

- **Quanta Magazine** (mathematics / computer science / AI coverage),
- **Terence Tao's research blog**,
- **arXiv** — newest submissions in optimisation, probability, statistics, ML theory, game theory, information theory,
  complexity and mathematical finance that mention theorems, proofs, bounds or convergence,
- **Hugging Face Daily Papers** (filtered for mathematical results).

Items are classified into the archive's fields, scored (field coverage + mathematical signal + source reliability +
recency), capped per source, de-duplicated against the past week and written to `content/daily/feed.json`, which keeps
seven days. Summaries are the sources' own abstracts/descriptions; preprints are labelled as not yet peer-reviewed.
The home page also fetches the newest `feed.json` from the default branch at runtime, so it is fresh even between
deploys. The committed feed is a manually verified seed until the first scheduled run.

## Save → propose → review → merge

1. **Save.** Bookmarking a finding stores it in the browser (`localStorage`) instantly — no account.
2. **Propose.** The reader can propose it for the public archive. This files an issue labelled `archive-submission`
   containing a JSON payload and a tracking marker — either silently through the optional worker
   (`worker/submit-worker.js`, set the repository variable `MATHS_SUBMIT_ENDPOINT`) or, without it, through a
   pre-filled GitHub issue form (`.github/ISSUE_TEMPLATE/archive-submission.yml`).
3. **Review.** `.github/workflows/maths-rediscovered-intake.yml` validates the payload and acknowledges the issue. A
   maintainer adds the `approved` label; the workflow writes `content/community/<id>.json` and opens a pull request
   that `Closes #<issue>`.
4. **Merge.** Merging publishes the entry under *Community additions*. The reader's **Saved** page polls the public
   GitHub API and shows each item's stage: Private → In review → Approved · PR open → Merged / In the archive (or Declined).

## Run locally

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # feed parser + intake validation tests
npm run test:objects # builds every 3D object across its dial range
npm run objects      # re-render public/objects/ after changing a model (needs Playwright)
npm run build        # type-check and production build into dist/
npm run feed:fetch   # refresh content/daily/feed.json from the live sources
```

## One-time setup after merging to the default branch

Scheduled and issue-triggered workflows only run from the repository's default branch.

1. **Settings → Pages → Source: GitHub Actions** (the site deploys to `https://<owner>.github.io/<repo>/`).
2. **Settings → Actions → General → Workflow permissions:** read and write, and tick *Allow GitHub Actions to create
   and approve pull requests* (needed for the approval PRs).
3. Run **Actions → “Maths Rediscovered — archive intake” → Run workflow** once to create the `archive-submission`,
   `approved` and `needs-fix` labels.
4. Optional, for in-page submissions without a GitHub account: deploy `worker/` with Wrangler
   (`npx wrangler deploy`, `npx wrangler secret put GITHUB_TOKEN` with a fine-grained token scoped to this repository
   with *Issues: read & write*), then set the repository variable `MATHS_SUBMIT_ENDPOINT` to the worker URL.

## Editorial standards

- Every claim is tied to a reference a reader can check; open problems are never presented as settled.
- Video IDs were checked against YouTube listings when the entries were written.
- Corrections are welcome as issues.
