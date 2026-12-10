# Maths Rediscovered

An archive library of the theorems that quietly run modern AI, trading systems and game engines — plus a daily
feed of new, reliable mathematical findings that readers can save and propose for the archive.

Every archive entry contains:

| Section | What it holds |
| --- | --- |
| Statement | The formal statement (KaTeX) and a plain-language intuition |
| Live diagram | An interactive model computed in the browser — sliders, simulations, solvers |
| Video explainers | Click-to-load YouTube explainers (no third-party player loads until you press play) |
| History | A short history plus a dated timeline |
| Where it is used | Real-world uses across AI, finance, games and engineering |
| Proof | A complete proof where it fits, otherwise a faithful outline with the key estimates |
| Inside AI systems | A step-by-step pipeline showing where the result does work in production, with a code sketch |
| References | Original papers (DOI / arXiv), textbooks and lecture notes |

## The catalogue (20 entries)

| No. | Entry | Live diagram |
| --- | --- | --- |
| MR-001 | Bayes' theorem | Area diagram of base-rate effects (LLM detector, diagnostics, spam) |
| MR-002 | Central limit theorem | Standardised sample means vs. the normal curve, with Berry–Esseen bound |
| MR-003 | Hoeffding's inequality | 40 simulated benchmark runs inside the confidence band |
| MR-004 | Markov chain convergence (Perron–Frobenius) | PageRank random surfer converging to π |
| MR-005 | Shannon's source coding theorem | Live Huffman coding; block coding approaching entropy |
| MR-006 | Gibbs' inequality & KL divergence | Forward vs. reverse KL fits (mass-covering vs. mode-seeking) |
| MR-007 | Softmax as the maximum-entropy distribution | Next-token temperature + nucleus sampling |
| MR-008 | Universal approximation theorem | The constructive proof: steep sigmoids tracing a target |
| MR-009 | Backpropagation & the cheap gradient principle | Computational graph with forward/backward values and a finite-difference check |
| MR-010 | Convergence of gradient descent | Ill-conditioned bowl, step size, momentum, and the O(1/k) bound |
| MR-011 | Eckart–Young–Mirsky theorem | In-browser SVD of an image; measured error = tail energy |
| MR-012 | Johnson–Lindenstrauss lemma | Random projection of 1,000-D points, distortion histogram |
| MR-013 | Rotary position embedding identity (RoPE) | Rotating q/k vectors; shift invariance; long-range decay |
| MR-014 | Bellman optimality via Banach's fixed point | Value iteration on a slippery gridworld, γᵏ contraction |
| MR-015 | Logarithmic regret of UCB (Lai–Robbins) | UCB1 vs. ε-greedy vs. greedy regret curves |
| MR-016 | Von Neumann's minimax theorem | Mixed-strategy lower envelope for 2×2 zero-sum games |
| MR-017 | Zermelo's theorem (determinacy of chess) | Tic-tac-toe solved by backward induction; alpha–beta savings |
| MR-018 | The Kelly criterion | Growth-rate curve and simulated half/full/double-Kelly bettors |
| MR-019 | Itô's lemma & Black–Scholes | GBM paths and Monte Carlo converging to the closed form |
| MR-020 | P versus NP (and Cook–Levin) — *open* | 3-SAT: instant verification vs. exponential search |

Entries live in `src/content/theorems/*.ts` (typed by `src/types.ts`); diagrams in `src/viz/` (one lazy-loaded chunk each).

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
