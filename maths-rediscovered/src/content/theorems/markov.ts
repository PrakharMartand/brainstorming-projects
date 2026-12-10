import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'markov-chain-convergence',
  catalog: 'MR-004',
  title: 'Markov Chain Convergence (Perron–Frobenius)',
  aka: ['ergodic theorem for finite Markov chains', 'Perron–Frobenius theorem', 'PageRank theorem'],
  status: 'proven',
  year: 1907,
  yearLabel: '1906 – 1912',
  authors: ['Andrey Markov', 'Oskar Perron', 'Georg Frobenius', 'Wolfgang Doeblin'],
  domains: ['probability', 'linear-algebra', 'llm-inference'],
  oneLiner: t`A random walk on finitely many states that can always reach everywhere forgets where it started: its distribution converges, geometrically fast, to one unique stationary distribution.`,
  statement: t`P \in \mathbb R^{n\times n} \text{ stochastic},\ P_{ij} \ge \varepsilon > 0\ \forall i,j \;\Longrightarrow\; \exists!\,\pi:\ \pi P = \pi,\ \ \text{and}\ \ \|\mu P^k - \pi\|_{TV} \le (1-n\varepsilon)^k \ \ \forall \mu`,
  statementNote: t`More generally (Perron–Frobenius): an irreducible, aperiodic stochastic matrix has eigenvalue 1 with a strictly positive left eigenvector $\pi$, all other eigenvalues satisfy $|\lambda|<1$, and $\mu P^k \to \pi$ at rate $O(|\lambda_2|^k)$.`,
  intuition: t`Pour a unit of “probability sand” onto one state and let every state pass its sand along the outgoing edges each step. If every state can eventually feed every other, and the flow does not oscillate in a fixed cycle, the sand settles into a fixed pattern that no longer depends on where you started. That pattern is the stationary distribution — the long-run fraction of time a walker spends in each state.

PageRank is exactly this: a random surfer clicks links with probability $\alpha$ and teleports to a random page otherwise. Teleporting makes every transition probability positive, so the theorem guarantees a unique, well-defined ranking.`,
  history: {
    summary: t`Andrey Markov introduced dependent chains in 1906 to show — against a claim by Pavel Nekrasov — that the law of large numbers does not need independence. In 1913 he analysed the alternation of vowels and consonants in Pushkin's *Eugene Onegin*, the first statistical language model. Independently, Oskar Perron (1907) proved that positive matrices have a unique dominant positive eigenvector, and Georg Frobenius (1912) extended this to irreducible non-negative matrices. Wolfgang Doeblin's coupling arguments in the 1930s gave the probabilistic proof used below. Claude Shannon's 1948 paper generated English-like text from Markov models of letters and words; fifty years later Brin and Page's PageRank built a search engine on the stationary distribution of the web graph.`,
    timeline: [
      { year: '1906', event: 'Markov defines chains of dependent random variables.' },
      { year: '1907', event: "Perron's theorem on positive matrices." },
      { year: '1912', event: 'Frobenius extends it to irreducible non-negative matrices.' },
      { year: '1913', event: 'Markov models vowel/consonant sequences in *Eugene Onegin*.' },
      { year: '1948', event: "Shannon's n-gram Markov approximations of English." },
      { year: '1953', event: 'Metropolis et al. invent Markov chain Monte Carlo.' },
      { year: '1998', event: 'Brin & Page describe PageRank in “The Anatomy of a Large-Scale Hypertextual Web Search Engine”.' },
    ],
  },
  uses: [
    { area: 'Search & ranking', detail: t`PageRank and its descendants (TextRank for keyword extraction, personalised PageRank for graph retrieval) rank nodes by stationary probability.` },
    { area: 'MCMC sampling', detail: t`Metropolis–Hastings and Gibbs sampling build a chain whose stationary distribution is the target posterior; convergence is this theorem.` },
    { area: 'Credit & regime models', detail: t`Rating-migration matrices and regime-switching models in finance are Markov chains whose long-run distributions inform capital and risk.` },
    { area: 'Queueing & reliability', detail: t`Steady-state utilisation of servers and failure/repair systems are stationary distributions.` },
    { area: 'Language modelling', detail: t`From Shannon's n-grams to modern decoders, text generation is a walk on a state space of contexts.` },
  ],
  proof: {
    approach: t`Doeblin's coupling/contraction proof: positivity of the entries makes $\mu \mapsto \mu P$ a strict contraction in total-variation distance, and Banach's fixed-point theorem does the rest.`,
    steps: [
      {
        title: 'Minorisation',
        body: t`Let $u$ be the uniform distribution. Since $P_{ij}\ge\varepsilon$, we can write $P = n\varepsilon\,\mathbf 1 u + (1-n\varepsilon)\,Q$ where $Q = (P - n\varepsilon\,\mathbf 1u)/(1-n\varepsilon)$ is again a stochastic matrix (entries $\ge 0$, rows sum to 1). (If $n\varepsilon = 1$ then $P=\mathbf 1u$ and the claim is immediate.)`,
      },
      {
        title: 'Contraction in total variation',
        body: t`For distributions $\mu,\nu$: $\mu P - \nu P = n\varepsilon(\mu\mathbf 1 - \nu\mathbf 1)u + (1-n\varepsilon)(\mu-\nu)Q = (1-n\varepsilon)(\mu-\nu)Q$, because $\mu\mathbf 1 = \nu\mathbf 1 = 1$. A stochastic matrix never increases $\ell_1$ norm, so $\|\mu P - \nu P\|_{TV} \le (1-n\varepsilon)\|\mu-\nu\|_{TV}$.`,
      },
      {
        title: 'Existence and uniqueness',
        body: t`The simplex of distributions is a complete metric space under TV distance, and $\mu\mapsto\mu P$ is a contraction on it. By Banach's fixed-point theorem it has exactly one fixed point $\pi = \pi P$.`,
      },
      {
        title: 'Geometric convergence',
        body: t`Iterating with $\nu = \pi$: $\|\mu P^k - \pi\|_{TV} = \|\mu P^k - \pi P^k\|_{TV} \le (1-n\varepsilon)^k\|\mu - \pi\|_{TV} \le (1-n\varepsilon)^k$.`,
      },
      {
        title: 'PageRank instance',
        body: t`With damping $\alpha$, $P = \alpha A + (1-\alpha)\mathbf 1u$ has $P_{ij}\ge (1-\alpha)/n$, so $n\varepsilon = 1-\alpha$ and the error after $k$ power iterations is at most $\alpha^k$ — with $\alpha=0.85$, about 50 iterations give $10^{-4}$ accuracy.`,
      },
    ],
    remark: t`For irreducible, aperiodic chains without the positivity assumption, apply the argument to $P^m$ for an $m$ with $P^m > 0$ entrywise (such an $m$ exists by aperiodicity); the linear-algebra route via Perron–Frobenius gives the sharper rate $|\lambda_2|$.`,
  },
  inAI: {
    summary: t`An autoregressive language model defines a Markov chain on the space of contexts: the state is the text so far and each step appends a token. Practical systems use the chain's stationary behaviour in two ways. Retrieval pipelines rank documents, entities or passages with PageRank-style random walks over citation or knowledge graphs before handing them to the model (graph-based RAG). And sampling-based inference — MCMC over latent variables, or iterative refinement of generated text — relies on the convergence guaranteed here.`,
    pipeline: [
      { stage: 'Build the graph', detail: t`Nodes are passages or entities extracted from a corpus; edges are hyperlinks, citations or co-occurrence.` },
      { stage: 'Make it ergodic', detail: t`Add teleportation (damping $\alpha\approx0.85$), optionally biased toward nodes matching the user's query (personalised PageRank).` },
      { stage: 'Power iteration', detail: t`Repeat $\pi \leftarrow \pi P$ on sparse matrices; error falls like $\alpha^k$.` },
      { stage: 'Retrieve', detail: t`Pass the top-$k$ nodes by $\pi$ as context to the LLM, which answers with the graph's most central evidence.` },
    ],
    code: {
      language: 'python',
      caption: 'Personalised PageRank by power iteration (sparse)',
      source: t`
import numpy as np
import scipy.sparse as sp

def pagerank(adj: sp.csr_matrix, alpha=0.85, personalise=None, tol=1e-8):
    n = adj.shape[0]
    out = np.asarray(adj.sum(axis=1)).ravel()
    P = sp.diags(1 / np.maximum(out, 1)) @ adj          # row-stochastic link matrix
    u = np.full(n, 1 / n) if personalise is None else personalise / personalise.sum()
    pi = u.copy()
    while True:
        dangling = pi[out == 0].sum()                    # pages with no links teleport
        new = alpha * (pi @ P + dangling * u) + (1 - alpha) * u
        if np.abs(new - pi).sum() < tol:                 # TV distance shrinks like alpha^k
            return new
        pi = new
`,
    },
  },
  viz: 'markov',
  vizCaption: t`A six-page web with damping $\alpha$. Node size is the random surfer's probability after $k$ steps; the bars show the stationary distribution $\pi$ (red ticks = current). The log-scale curve shows geometric convergence at a rate no worse than $\alpha$.`,
  videos: [
    { id: 'i3AkTO9HLXo', title: 'Markov Chains Clearly Explained! Part 1', channel: 'Normalized Nerd' },
    { id: 'E4WcBWuQQws', title: 'Markov Chains: Generating Sherlock Holmes Stories', channel: 'Normalized Nerd' },
  ],
  references: [
    { label: 'Brin & Page (1998). The Anatomy of a Large-Scale Hypertextual Web Search Engine. Computer Networks 30.', url: 'https://doi.org/10.1016/S0169-7552(98)00110-X', kind: 'paper' },
    { label: 'Levin, Peres & Wilmer. Markov Chains and Mixing Times (2nd ed., AMS) — free PDF.', url: 'https://pages.uoregon.edu/dlevin/MARKOV/', kind: 'book' },
    { label: 'Shannon, C. E. (1948). A Mathematical Theory of Communication.', url: 'https://doi.org/10.1002/j.1538-7305.1948.tb01338.x', kind: 'paper' },
    { label: 'Perron–Frobenius theorem — Wikipedia.', url: 'https://en.wikipedia.org/wiki/Perron%E2%80%93Frobenius_theorem', kind: 'encyclopedia' },
  ],
  related: ['bellman-banach-fixed-point', 'shannon-source-coding', 'eckart-young-mirsky'],
};

export default entry;
