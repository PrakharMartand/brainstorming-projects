import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'softmax-gibbs-variational-principle',
  catalog: 'MR-007',
  title: 'Softmax as the Maximum-Entropy Distribution',
  aka: ['Gibbs variational principle', 'Boltzmann distribution', 'log-sum-exp duality'],
  status: 'proven',
  year: 1957,
  yearLabel: '1877 – 1957',
  authors: ['Ludwig Boltzmann', 'J. Willard Gibbs', 'Edwin T. Jaynes'],
  domains: ['llm-inference', 'information-theory', 'optimization'],
  oneLiner: t`Softmax with temperature $T$ is the unique distribution that maximises expected score plus $T$ times entropy — the precise sense in which temperature trades accuracy for diversity.`,
  statement: t`\operatorname{softmax}(z/T)_i = \frac{e^{z_i/T}}{\sum_j e^{z_j/T}} \;=\; \arg\max_{p\in\Delta_n}\ \Big\{\langle p, z\rangle + T\,H(p)\Big\},\qquad \max = T\log\sum_j e^{z_j/T}`,
  statementNote: t`As $T\to 0$ the maximiser concentrates on $\arg\max_i z_i$ (greedy decoding); as $T\to\infty$ it tends to the uniform, maximum-entropy distribution.`,
  intuition: t`A language model ends each step with a vector of logits $z$ — unnormalised scores for every token. To turn scores into probabilities you face a trade-off: put all mass on the best score (accurate but repetitive) or spread it out (diverse but sloppy). If you measure “spread” by Shannon entropy and weigh it by a temperature $T$, there is exactly one best compromise, and it is the softmax.

Physicists met this first: a system in contact with a heat bath at temperature $T$ occupies state $i$ with probability $\propto e^{-E_i/kT}$, the distribution that minimises free energy. Logits are negative energies; sampling temperature is literally temperature.`,
  history: {
    summary: t`Ludwig Boltzmann derived the exponential distribution of energies in 1868–1877; J. Willard Gibbs formalised canonical ensembles and the free-energy variational principle in 1902. In 1957 Edwin Jaynes reframed statistical mechanics as inference: the Gibbs distribution is the least-biased (maximum-entropy) distribution consistent with known averages. The same formula entered decision theory as Luce's choice axiom (1959) and econometrics as McFadden's conditional logit (1974, Nobel Prize 2000). John Bridle named it “softmax” in 1990 when proposing it as the output layer of neural classifiers; since 2017 it sits inside every attention head of every transformer.`,
    timeline: [
      { year: '1877', event: 'Boltzmann’s probabilistic interpretation of entropy and the exponential distribution.' },
      { year: '1902', event: 'Gibbs: canonical ensemble and free-energy minimisation.' },
      { year: '1957', event: 'Jaynes: “Information Theory and Statistical Mechanics” — the maximum-entropy principle.' },
      { year: '1974', event: 'McFadden’s conditional logit model of discrete choice.' },
      { year: '1990', event: 'Bridle coins “softmax” for neural-network outputs.' },
      { year: '2015', event: 'Distillation uses high-temperature softmax to expose “dark knowledge”.' },
      { year: '2017', event: 'Transformers compute attention as $\\operatorname{softmax}(QK^\\top/\\sqrt d)V$.' },
      { year: '2019', event: 'Nucleus (top-$p$) sampling truncates the softmax tail to avoid degenerate text.' },
    ],
  },
  uses: [
    { area: 'Classification', detail: t`The softmax output layer with cross-entropy loss is the standard multiclass classifier.` },
    { area: 'Attention', detail: t`Each query distributes attention over keys with $\operatorname{softmax}(q\cdot k_j/\sqrt d)$ — a maximum-entropy weighting of similarity scores.` },
    { area: 'Decoding', detail: t`Temperature, top-$k$ and top-$p$ sampling all reshape the softmax over the vocabulary.` },
    { area: 'Reinforcement learning', detail: t`Boltzmann exploration and entropy-regularised (“soft”) RL such as Soft Actor-Critic use softmax policies over action values.` },
    { area: 'Economics & markets', detail: t`Logit choice models predict market shares and price elasticities; quantal-response equilibria model boundedly rational traders.` },
  ],
  proof: {
    approach: t`Rewrite the objective as a constant minus a KL divergence; Gibbs' inequality then identifies the maximiser immediately.`,
    steps: [
      {
        title: 'Name the candidate',
        body: t`Let $Z = \sum_j e^{z_j/T}$ and $q_i = e^{z_i/T}/Z$, so $z_i = T\log q_i + T\log Z$.`,
      },
      {
        title: 'Rewrite the objective',
        body: t`For any $p\in\Delta_n$: $\langle p,z\rangle + T H(p) = \sum_i p_i\big(T\log q_i + T\log Z\big) - T\sum_i p_i\log p_i = T\log Z - T\sum_i p_i\log\frac{p_i}{q_i}$.`,
      },
      {
        title: 'Recognise KL',
        body: t`That is $\langle p,z\rangle + TH(p) = T\log Z - T\,D_{\mathrm{KL}}(p\|q)$. By Gibbs' inequality $D_{\mathrm{KL}}(p\|q)\ge 0$ with equality iff $p=q$.`,
      },
      {
        title: 'Conclude',
        body: t`The objective is at most $T\log Z = T\log\sum_j e^{z_j/T}$, attained uniquely at $p = q = \operatorname{softmax}(z/T)$.`,
      },
      {
        title: t`Limits in $T$`,
        body: t`If $z_1$ is the unique maximum, $q_1 = 1/\big(1+\sum_{j>1}e^{-(z_1-z_j)/T}\big)\to 1$ as $T\to 0$. As $T\to\infty$, $e^{z_i/T}\to 1$ for every $i$, so $q\to$ uniform.`,
      },
    ],
    remark: t`A useful corollary: $\nabla_z \big[T\log\sum_j e^{z_j/T}\big] = \operatorname{softmax}(z/T)$, so log-sum-exp is a smooth maximum whose gradient is the softmax. In code, always subtract $\max_j z_j$ before exponentiating — it leaves the result unchanged and prevents overflow.`,
  },
  inAI: {
    summary: t`Softmax runs twice per layer per token in a transformer (once per attention head) and once more at the output to turn logits into a next-token distribution. At inference time the deployer controls its temperature and truncation; at training time the same function appears in the cross-entropy loss, where its gradient is simply $\text{softmax}(z) - \text{onehot}(y)$.`,
    pipeline: [
      { stage: 'Logits', detail: t`The final layer produces a score $z_i$ for each of ~100k–250k vocabulary tokens.` },
      { stage: 'Temperature', detail: t`Divide by $T$: $T<1$ sharpens (more deterministic), $T>1$ flattens (more varied).` },
      { stage: 'Truncate', detail: t`Top-$k$ keeps the $k$ best tokens; top-$p$ keeps the smallest set with cumulative mass $\ge p$. Renormalise.` },
      { stage: 'Sample', detail: t`Draw one token (or take the argmax for greedy decoding) and append it to the context.` },
      { stage: 'Inside attention', detail: t`The same normalisation turns query–key dot products into mixing weights; fused kernels (FlashAttention) compute it tile-by-tile with a running max and running sum.` },
    ],
    code: {
      language: 'python',
      caption: 'Numerically stable temperature + nucleus sampling',
      source: t`
import torch

def sample(logits: torch.Tensor, temperature=0.8, top_p=0.95) -> int:
    if temperature == 0:
        return int(logits.argmax())
    z = logits / temperature
    probs = torch.softmax(z - z.max(), dim=-1)        # subtract max: same result, no overflow
    sorted_p, idx = probs.sort(descending=True)
    keep = sorted_p.cumsum(-1) - sorted_p < top_p     # smallest prefix with mass >= top_p
    sorted_p = sorted_p * keep
    choice = torch.multinomial(sorted_p / sorted_p.sum(), 1)
    return int(idx[choice])
`,
    },
  },
  viz: 'softmax',
  vizCaption: t`Next-token distribution for a short prompt. Temperature reshapes the softmax (blue); nucleus truncation removes the tail and renormalises (red). Entropy rises toward its maximum, $\log_2 10$ bits, as $T$ grows.`,
  videos: [
    { id: 'wjZofJX0v4M', title: 'Transformers, the tech behind LLMs (softmax & temperature)', channel: '3Blue1Brown' },
    { id: 'eMlx5fFNoYc', title: 'Attention in transformers, step-by-step', channel: '3Blue1Brown' },
    { id: 'M4X07FFRKik', title: 'Gentle Introduction to LLM Sampling: Greedy, Top-k, Top-p, and Temperature' },
  ],
  references: [
    { label: 'Jaynes, E. T. (1957). Information Theory and Statistical Mechanics. Phys. Rev. 106, 620.', url: 'https://doi.org/10.1103/PhysRev.106.620', kind: 'paper' },
    { label: 'Vaswani et al. (2017). Attention Is All You Need.', url: 'https://arxiv.org/abs/1706.03762', kind: 'paper' },
    { label: 'Holtzman et al. (2019). The Curious Case of Neural Text Degeneration (nucleus sampling).', url: 'https://arxiv.org/abs/1904.09751', kind: 'paper' },
    { label: 'Dao et al. (2022). FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness.', url: 'https://arxiv.org/abs/2205.14135', kind: 'paper' },
    { label: 'Softmax function — Wikipedia.', url: 'https://en.wikipedia.org/wiki/Softmax_function', kind: 'encyclopedia' },
  ],
  related: ['kl-divergence-gibbs-inequality', 'shannon-source-coding', 'rope-relative-position'],
};

export default entry;
