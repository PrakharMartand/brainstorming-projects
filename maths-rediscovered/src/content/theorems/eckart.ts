import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'eckart-young-mirsky',
  catalog: 'MR-011',
  title: 'Eckart–Young–Mirsky Theorem',
  aka: ['best low-rank approximation', 'truncated SVD optimality'],
  status: 'proven',
  year: 1936,
  yearLabel: '1907 / 1936 / 1960',
  authors: ['Erhard Schmidt', 'Carl Eckart', 'Gale Young', 'Leon Mirsky'],
  domains: ['linear-algebra', 'llm-training', 'llm-inference'],
  oneLiner: t`Keeping the top $k$ singular values of a matrix gives the best possible rank-$k$ approximation, and the error is exactly the energy in the singular values you threw away.`,
  statement: t`\begin{gathered}A = \sum_{i=1}^{r}\sigma_i u_i v_i^\top,\qquad A_k = \sum_{i=1}^{k}\sigma_i u_i v_i^\top \\ \min_{\operatorname{rank}B\le k}\|A-B\|_F = \|A-A_k\|_F = \Big(\sum_{i>k}\sigma_i^2\Big)^{1/2},\qquad \min_{\operatorname{rank}B\le k}\|A-B\|_2 = \sigma_{k+1}\end{gathered}`,
  statementNote: t`Mirsky (1960) extended optimality to every unitarily invariant norm.`,
  intuition: t`The singular value decomposition writes any matrix as a sum of rank-one “layers”, each an outer product of an input direction and an output direction, sorted by importance $\sigma_1\ge\sigma_2\ge\cdots$. The theorem says the obvious greedy idea — keep the biggest layers — is not just good but optimal, and the leftover error is fully described by the discarded $\sigma$'s.

When the spectrum decays quickly (images, word co-occurrence counts, weight updates during fine-tuning), a handful of layers carries almost all the energy, so a matrix with millions of entries can be stored, transmitted or learned with a few thousand numbers.`,
  history: {
    summary: t`The singular value decomposition was discovered independently by Eugenio Beltrami (1873) and Camille Jordan (1874). Erhard Schmidt proved the approximation property for integral operators in 1907. Psychometricians Carl Eckart and Gale Young rediscovered it for matrices in 1936 while studying factor analysis, and Leon Mirsky (1960) generalised it to all unitarily invariant norms. Gene Golub and William Kahan's 1965 algorithm made SVD computable at scale. Low-rank methods then powered latent semantic analysis (1990), the Netflix Prize recommender systems (2006–2009), and — since 2021 — parameter-efficient fine-tuning of large language models with LoRA.`,
    timeline: [
      { year: '1873–74', event: 'Beltrami and Jordan discover the singular value decomposition.' },
      { year: '1907', event: 'Schmidt’s approximation theorem for integral operators.' },
      { year: '1936', event: 'Eckart & Young, “The approximation of one matrix by another of lower rank”.' },
      { year: '1960', event: 'Mirsky: optimality in all unitarily invariant norms.' },
      { year: '1965', event: 'Golub & Kahan’s practical SVD algorithm.' },
      { year: '1990', event: 'Latent semantic analysis applies truncated SVD to term–document matrices.' },
      { year: '2021', event: 'LoRA: fine-tune LLMs by learning low-rank weight updates.' },
      { year: '2024', event: 'GaLore projects gradients onto low-rank subspaces; DeepSeek-V2’s latent attention compresses the KV cache with low-rank projections.' },
    ],
  },
  uses: [
    { area: 'PCA', detail: t`Principal components are the top singular vectors of the centred data matrix; projecting onto them is the best $k$-dimensional linear summary.` },
    { area: 'Recommender systems', detail: t`User–item rating matrices are modelled as low rank: a few latent “taste” factors explain most ratings.` },
    { area: 'Model compression', detail: t`Factorising weight matrices into $U_kV_k^\top$ cuts parameters and FLOPs when the spectrum decays.` },
    { area: 'Risk models', detail: t`Factor models of asset returns keep the top eigen-portfolios of the covariance matrix and treat the rest as idiosyncratic noise.` },
  ],
  proof: {
    approach: t`Spectral norm: a dimension-counting argument. Frobenius norm: Weyl's inequality for singular values.`,
    steps: [
      {
        title: 'The truncation error',
        body: t`$A - A_k = \sum_{i>k}\sigma_iu_iv_i^\top$ is itself an SVD, so $\|A-A_k\|_2 = \sigma_{k+1}$ and $\|A-A_k\|_F^2 = \sum_{i>k}\sigma_i^2$. It remains to show no rank-$k$ $B$ does better.`,
      },
      {
        title: 'Spectral norm lower bound',
        body: t`Let $\operatorname{rank}B\le k$. Its null space has dimension $\ge n-k$, and $V_{k+1}=\operatorname{span}(v_1,\dots,v_{k+1})$ has dimension $k+1$, so they share a unit vector $w = \sum_{i\le k+1}c_iv_i$. Then $\|(A-B)w\| = \|Aw\| = \big(\sum_{i\le k+1}\sigma_i^2c_i^2\big)^{1/2} \ge \sigma_{k+1}$. Hence $\|A-B\|_2\ge\sigma_{k+1}$.`,
      },
      {
        title: "Weyl's inequality",
        body: t`For any matrices $X,Y$: $\sigma_{i+j-1}(X+Y)\le\sigma_i(X)+\sigma_j(Y)$. (Apply the variational characterisation $\sigma_m(M) = \min_{\operatorname{rank}R\le m-1}\|M-R\|_2$, which step 2 just proved, with $R = R_X + R_Y$.)`,
      },
      {
        title: 'Frobenius norm lower bound',
        body: t`Take $X = A-B$, $Y = B$, $j = k+1$. Since $\operatorname{rank}B\le k$, $\sigma_{k+1}(B) = 0$, so $\sigma_{i+k}(A)\le\sigma_i(A-B)$ for every $i$. Squaring and summing: $\|A-B\|_F^2 = \sum_i\sigma_i(A-B)^2 \ge \sum_{i}\sigma_{i+k}(A)^2 = \|A-A_k\|_F^2$.`,
      },
    ],
  },
  inAI: {
    summary: t`LoRA freezes a pre-trained weight $W\in\mathbb R^{d\times d}$ and learns $\Delta W = BA$ with $B\in\mathbb R^{d\times r}$, $A\in\mathbb R^{r\times d}$, $r\ll d$. Eckart–Young explains when this works: if the full fine-tuning update has a rapidly decaying spectrum, the best rank-$r$ update loses only $\big(\sum_{i>r}\sigma_i^2\big)^{1/2}$. The same theorem guides compressing weights after training, choosing ranks per layer, and compressing the key–value cache at inference time.`,
    pipeline: [
      { stage: 'Freeze', detail: t`Keep the base model's weights fixed (often quantised to 4 bits).` },
      { stage: 'Inject adapters', detail: t`For chosen layers (attention projections, MLPs) add $BA$ with rank $r$ of 8–64; initialise $B=0$ so training starts at the base model.` },
      { stage: 'Train', detail: t`Only $2dr$ parameters per layer receive gradients — often <1% of the model — cutting optimiser memory dramatically.` },
      { stage: 'Merge or swap', detail: t`At serving time add $BA$ into $W$ (no extra latency) or keep many adapters and switch per request.` },
      { stage: 'Diagnose rank', detail: t`The SVD of a full fine-tuning delta tells you how much is lost at rank $r$: exactly the tail energy.` },
    ],
    code: {
      language: 'python',
      caption: 'Best rank-r approximation of a weight update and its guaranteed error',
      source: t`
import torch

def best_rank_r(delta_w: torch.Tensor, r: int):
    U, S, Vh = torch.linalg.svd(delta_w, full_matrices=False)
    B = U[:, :r] * S[:r]                      # d x r
    A = Vh[:r, :]                             # r x d
    err_fro = S[r:].pow(2).sum().sqrt()       # Eckart–Young: no rank-r matrix does better
    kept = S[:r].pow(2).sum() / S.pow(2).sum()
    return B, A, float(err_fro), float(kept)
`,
    },
  },
  viz: 'eckart-young',
  vizCaption: t`A $64\times64$ matrix rendered as an image, its full SVD computed in your browser by Jacobi rotations, and the rank-$k$ reconstruction. The measured Frobenius error equals the tail energy of the singular values exactly — the theorem, verified numerically.`,
  videos: [
    { id: 'xy3QyyhiuY4', title: 'Singular Value Decomposition (SVD): Matrix Approximation', channel: 'Steve Brunton' },
    { id: 'gXbThCXjZFM', title: 'Singular Value Decomposition (SVD): Overview', channel: 'Steve Brunton' },
  ],
  references: [
    { label: 'Eckart, C. & Young, G. (1936). The approximation of one matrix by another of lower rank. Psychometrika 1.', url: 'https://doi.org/10.1007/BF02288367', kind: 'paper' },
    { label: 'Hu et al. (2021). LoRA: Low-Rank Adaptation of Large Language Models.', url: 'https://arxiv.org/abs/2106.09685', kind: 'paper' },
    { label: 'Zhao et al. (2024). GaLore: Memory-Efficient LLM Training by Gradient Low-Rank Projection.', url: 'https://arxiv.org/abs/2403.03507', kind: 'paper' },
    { label: 'DeepSeek-AI (2024). DeepSeek-V2 (Multi-head Latent Attention).', url: 'https://arxiv.org/abs/2405.04434', kind: 'paper' },
    { label: 'Brunton & Kutz, Data-Driven Science and Engineering, ch. 1 (SVD).', url: 'https://databookuw.com/', kind: 'book' },
  ],
  related: ['johnson-lindenstrauss-lemma', 'universal-approximation-theorem', 'markov-chain-convergence'],
};

export default entry;
