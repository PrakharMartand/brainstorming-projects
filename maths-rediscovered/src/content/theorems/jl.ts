import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'johnson-lindenstrauss-lemma',
  catalog: 'MR-012',
  title: 'Johnson–Lindenstrauss Lemma',
  aka: ['JL lemma', 'random projection lemma'],
  status: 'proven',
  year: 1984,
  authors: ['William B. Johnson', 'Joram Lindenstrauss'],
  domains: ['linear-algebra', 'probability', 'llm-inference'],
  oneLiner: t`Any $n$ points in any number of dimensions can be squashed into $O(\log n/\varepsilon^2)$ dimensions by a random linear map while every pairwise distance changes by at most a factor $1\pm\varepsilon$.`,
  statement: t`\begin{gathered}0<\varepsilon<1,\quad |X| = n,\quad k \ge \frac{4\ln n}{\varepsilon^2/2-\varepsilon^3/3}\quad\Longrightarrow\quad \exists\, f:\mathbb R^d\to\mathbb R^k \text{ linear}: \\ (1-\varepsilon)\|u-v\|^2\le\|f(u)-f(v)\|^2\le(1+\varepsilon)\|u-v\|^2\qquad \forall u,v\in X\end{gathered}`,
  statementNote: t`A matrix with i.i.d. $\mathcal N(0,1/k)$ entries works with probability at least $1-1/n$; the bound $k = \Theta(\varepsilon^{-2}\log n)$ is optimal (Larsen & Nelson, 2017).`,
  intuition: t`In high dimensions, a random direction is almost orthogonal to any fixed vector, and the squared length of a vector's projection onto $k$ random directions concentrates sharply around its expected value. Distances are just lengths of difference vectors, so all $\binom n2$ of them are preserved at once — and a union bound costs only $\log n$ extra dimensions.

Remarkably, the target dimension does not depend on the original dimension $d$ at all. A million points in a billion dimensions fit into a few thousand.`,
  history: {
    summary: t`William Johnson and Joram Lindenstrauss proved the lemma in 1984 as a tool in functional analysis — extending Lipschitz maps from subsets of Hilbert space — in a conference volume on modern analysis and probability. Frankl and Maehara simplified it in 1988, and Indyk and Motwani (1998) brought it to computer science for approximate nearest-neighbour search. Dasgupta and Gupta's elementary proof (2003) and Achlioptas's “database-friendly” $\pm1$ matrices (2003) made it practical; Ailon and Chazelle's Fast JL transform (2006) made it fast. Larsen and Nelson proved in 2017 that the dimension bound cannot be improved.`,
    timeline: [
      { year: '1984', event: 'Johnson & Lindenstrauss prove the lemma.' },
      { year: '1998', event: 'Indyk & Motwani use it for approximate nearest-neighbour search.' },
      { year: '2003', event: 'Dasgupta & Gupta’s elementary proof; Achlioptas’s sparse ±1 projections.' },
      { year: '2006', event: 'Ailon & Chazelle: the Fast Johnson–Lindenstrauss Transform.' },
      { year: '2017', event: 'Larsen & Nelson: the $O(\\varepsilon^{-2}\\log n)$ bound is optimal.' },
      { year: '2020', event: 'Performer uses random features to approximate softmax attention in linear time.' },
      { year: '2024', event: 'QJL applies a JL transform plus 1-bit quantisation to compress LLM key–value caches.' },
    ],
  },
  uses: [
    { area: 'Vector search', detail: t`Random projections and locality-sensitive hashing shrink embedding vectors before nearest-neighbour search.` },
    { area: 'Streaming & sketching', detail: t`Count-sketch and AMS sketches estimate norms and inner products of huge vectors from tiny random summaries.` },
    { area: 'Compressed sensing', detail: t`JL-style concentration implies the restricted isometry property needed to recover sparse signals from few measurements.` },
    { area: 'Randomised linear algebra', detail: t`Sketch-and-solve least squares and randomised SVD multiply by a random matrix first to cut the problem size.` },
  ],
  proof: {
    approach: t`Show that a Gaussian projection preserves one fixed vector's length with exponentially high probability, then take a union bound over all pairs.`,
    steps: [
      {
        title: 'Reduce to a single vector',
        body: t`Let $R$ have i.i.d. $\mathcal N(0,1)$ entries and $f(x) = Rx/\sqrt k$. By linearity $f(u)-f(v) = f(u-v)$, so it suffices to show that for each fixed unit vector $x$, $\|f(x)\|^2\in[1-\varepsilon,1+\varepsilon]$ with high probability.`,
      },
      {
        title: 'Chi-square distribution',
        body: t`Each coordinate $(Rx)_j = \sum_i R_{ji}x_i$ is $\mathcal N(0,\|x\|^2) = \mathcal N(0,1)$ and coordinates are independent. So $k\|f(x)\|^2 = \sum_{j=1}^k (Rx)_j^2\sim\chi^2_k$ with mean $k$.`,
      },
      {
        title: 'Upper tail (Chernoff)',
        body: t`For $0<\lambda<1/2$, $\mathbb E e^{\lambda\chi^2_k} = (1-2\lambda)^{-k/2}$. Markov's inequality gives $\Pr(\chi^2_k\ge(1+\varepsilon)k)\le \big((1+\varepsilon)e^{-\varepsilon}\big)^{k/2}$ at the optimal $\lambda$. Using $\ln(1+\varepsilon)\le\varepsilon-\varepsilon^2/2+\varepsilon^3/3$, this is $\le\exp\!\big(-\tfrac k2(\varepsilon^2/2-\varepsilon^3/3)\big)$.`,
      },
      {
        title: 'Lower tail',
        body: t`Similarly, $\Pr(\chi^2_k\le(1-\varepsilon)k)\le\big((1-\varepsilon)e^{\varepsilon}\big)^{k/2}\le\exp\!\big(-\tfrac k2(\varepsilon^2/2-\varepsilon^3/3)\big)$.`,
      },
      {
        title: 'Union bound',
        body: t`With $k\ge 4\ln n/(\varepsilon^2/2-\varepsilon^3/3)$ each tail is at most $n^{-2}$, so one pair fails with probability $\le 2/n^2$. Over $\binom n2 < n^2/2$ pairs, the failure probability is $<1/n$. Hence a good $f$ exists, and a random one works with probability $>1-1/n$.`,
      },
    ],
  },
  inAI: {
    summary: t`Embedding models map text to vectors of 768–4,096 dimensions, and retrieval systems search billions of them. JL says random projections can shrink those vectors while preserving the distances that retrieval depends on, with a dimension set by the number of items and the tolerated distortion. The same concentration phenomenon explains why high-dimensional residual streams can hold far more nearly-orthogonal “feature directions” than they have dimensions — the superposition hypothesis in interpretability — and it underpins random-feature approximations of attention and recent key–value-cache compression schemes.`,
    pipeline: [
      { stage: 'Embed', detail: t`Encode documents into $d$-dimensional vectors (e.g. $d = 3072$).` },
      { stage: 'Project', detail: t`Multiply by a fixed random $k\times d$ matrix (Gaussian, $\pm1$, or a fast structured transform) with $k$ chosen from $n$ and $\varepsilon$.` },
      { stage: 'Quantise (optional)', detail: t`Keep only signs or a few bits per coordinate; inner products remain estimable.` },
      { stage: 'Index & search', detail: t`Build the ANN index on the compact vectors; re-rank the top candidates with full-precision vectors.` },
    ],
    code: {
      language: 'python',
      caption: 'Choosing k and projecting embeddings',
      source: t`
import numpy as np

def jl_dim(n_points, eps):
    return int(np.ceil(4 * np.log(n_points) / (eps**2 / 2 - eps**3 / 3)))

def project(X, k, seed=0):
    rng = np.random.default_rng(seed)
    R = rng.standard_normal((X.shape[1], k)) / np.sqrt(k)
    return X @ R

print(jl_dim(10_000_000, 0.2))   # ≈ 3,720 dims guarantee all pairs, independent of the original d
`,
    },
  },
  viz: 'johnson-lindenstrauss',
  vizCaption: t`Fifty points in 1,000 dimensions are projected to $k$ dimensions by a random Gaussian matrix. The histogram shows the squared-distance ratio for all 1,225 pairs; the green band is $1\pm\varepsilon$. Note how much smaller than the worst-case bound $k$ can be in practice.`,
  videos: [
    { id: 'eiDD6lwLZ2k', title: 'Class 8, Video 1: Johnson–Lindenstrauss Lemma' },
    { id: '6Av0ihrToO0', title: 'Sparsifying and Derandomizing the Johnson–Lindenstrauss Transform', channel: 'Jelani Nelson (talk)' },
  ],
  references: [
    { label: 'Dasgupta & Gupta (2003). An elementary proof of a theorem of Johnson and Lindenstrauss. Random Structures & Algorithms 22(1).', url: 'https://doi.org/10.1002/rsa.10073', kind: 'paper' },
    { label: 'Achlioptas (2003). Database-friendly random projections. J. Computer and System Sciences 66(4).', url: 'https://doi.org/10.1016/S0022-0000(03)00025-4', kind: 'paper' },
    { label: 'Larsen & Nelson (2017). Optimality of the Johnson–Lindenstrauss Lemma.', url: 'https://arxiv.org/abs/1609.02094', kind: 'paper' },
    { label: 'Choromanski et al. (2020). Rethinking Attention with Performers.', url: 'https://arxiv.org/abs/2009.14794', kind: 'paper' },
    { label: 'Elhage et al. (2022). Toy Models of Superposition.', url: 'https://arxiv.org/abs/2209.10652', kind: 'paper' },
    { label: 'Zandieh, Daliri & Han (2024). QJL: 1-Bit Quantized JL Transform for KV Cache Quantization.', url: 'https://arxiv.org/abs/2406.03482', kind: 'paper' },
  ],
  related: ['eckart-young-mirsky', 'hoeffding-inequality', 'rope-relative-position'],
};

export default entry;
