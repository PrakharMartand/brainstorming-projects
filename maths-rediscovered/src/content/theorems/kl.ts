import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'kl-divergence-gibbs-inequality',
  catalog: 'MR-006',
  title: "Gibbs' Inequality & KL Divergence",
  aka: ['non-negativity of relative entropy', 'information inequality'],
  status: 'proven',
  year: 1951,
  yearLabel: '1902 / 1951',
  authors: ['J. Willard Gibbs', 'Solomon Kullback', 'Richard Leibler'],
  domains: ['information-theory', 'llm-training', 'reinforcement-learning'],
  oneLiner: t`The relative entropy between two distributions is never negative and is zero only when they are identical — which is why minimising cross-entropy fits a model to data.`,
  statement: t`D_{\mathrm{KL}}(P\,\|\,Q) \;=\; \sum_x P(x)\log\frac{P(x)}{Q(x)} \;\ge\; 0, \quad \text{with equality iff } P = Q`,
  statementNote: t`Consequently $H(P,Q) = -\sum_x P(x)\log Q(x) = H(P) + D_{\mathrm{KL}}(P\|Q) \ge H(P)$: cross-entropy is minimised exactly at $Q = P$.`,
  intuition: t`$D_{\mathrm{KL}}(P\|Q)$ is the expected number of extra bits you pay when data comes from $P$ but you encode it with a code optimised for $Q$. Using the wrong code can never save bits on average — hence non-negativity.

It is not a distance: $D(P\|Q)\neq D(Q\|P)$. The forward direction punishes $Q$ for missing anything $P$ does (mass-covering); the reverse direction punishes $Q$ for putting mass where $P$ has none (mode-seeking). Which direction a training method minimises changes the behaviour of the resulting model.`,
  history: {
    summary: t`J. Willard Gibbs proved the inequality in *Elementary Principles in Statistical Mechanics* (1902) while studying the entropy of ensembles. Solomon Kullback and Richard Leibler, cryptanalysts at the US National Security Agency, introduced the divergence as a measure of “information for discrimination” between hypotheses in the *Annals of Mathematical Statistics* (1951); Kullback's 1959 book *Information Theory and Statistics* made it standard. It became central to machine learning through maximum-likelihood estimation, the expectation–maximisation algorithm, variational inference, and — most recently — the KL penalty that keeps RLHF-tuned language models close to their pre-trained selves.`,
    timeline: [
      { year: '1902', event: 'Gibbs proves the inequality in statistical mechanics.' },
      { year: '1951', event: 'Kullback & Leibler define the divergence for hypothesis discrimination.' },
      { year: '1977', event: 'Dempster, Laird & Rubin’s EM algorithm, analysed via KL.' },
      { year: '2013', event: 'Variational autoencoders train by maximising an ELBO containing a KL term.' },
      { year: '2015', event: 'Knowledge distillation (Hinton, Vinyals & Dean) matches softened teacher distributions.' },
      { year: '2022', event: 'InstructGPT’s RLHF objective penalises KL from the supervised policy.' },
      { year: '2023', event: 'Direct Preference Optimization derives its loss from the KL-regularised RLHF objective in closed form.' },
    ],
  },
  uses: [
    { area: 'Maximum likelihood', detail: t`Minimising average negative log-likelihood on data equals minimising $D(P_{\text{data}}\|Q_\theta)$ up to a constant.` },
    { area: 'Variational inference', detail: t`$\log p(x) = \text{ELBO} + D(q(z\mid x)\|p(z\mid x))$; non-negativity makes the ELBO a lower bound worth maximising.` },
    { area: 'Policy optimisation', detail: t`TRPO and PPO constrain or clip the KL between successive policies so updates stay in a trusted region.` },
    { area: 'Drift monitoring', detail: t`KL (or its symmetrised cousin, Jensen–Shannon) between live and training feature distributions flags data drift in production.` },
    { area: 'Model compression', detail: t`Distillation and quantisation-aware training minimise KL between the compact model's outputs and the original's.` },
  ],
  proof: {
    approach: t`A one-line consequence of the inequality $\ln y \le y - 1$ (equivalently, Jensen's inequality for the concave logarithm).`,
    steps: [
      {
        title: 'A tangent-line bound',
        body: t`For $y>0$, $\ln y \le y-1$, with equality only at $y=1$ — the concave function $\ln$ lies below its tangent at 1.`,
      },
      {
        title: 'Apply it pointwise',
        body: t`Restrict sums to $S = \{x: P(x)>0\}$. Then $-D(P\|Q) = \sum_{x\in S} P(x)\ln\frac{Q(x)}{P(x)} \le \sum_{x\in S}P(x)\Big(\frac{Q(x)}{P(x)}-1\Big) = \sum_{x\in S}Q(x) - 1 \le 0$.`,
      },
      {
        title: 'Equality case',
        body: t`Equality requires $Q(x)/P(x) = 1$ for every $x\in S$ (tangent equality) and $\sum_{x\in S} Q(x) = 1$, i.e. $Q = P$.`,
      },
      {
        title: 'Cross-entropy decomposition',
        body: t`$H(P,Q) = -\sum P\log Q = -\sum P\log P + \sum P\log\frac{P}{Q} = H(P) + D(P\|Q)$. Since $H(P)$ does not depend on the model, minimising cross-entropy over $Q$ minimises KL, attaining the optimum at $Q=P$.`,
      },
    ],
    remark: t`For Gaussians there is a closed form, used by the live diagram: $D(\mathcal N(\mu_1,\sigma_1^2)\|\mathcal N(\mu_2,\sigma_2^2)) = \ln\frac{\sigma_2}{\sigma_1} + \frac{\sigma_1^2 + (\mu_1-\mu_2)^2}{2\sigma_2^2} - \frac12$.`,
  },
  inAI: {
    summary: t`KL divergence appears at every stage of building an assistant model. Pre-training minimises forward KL to the data. Distillation minimises KL to a teacher. Reinforcement learning from human feedback maximises reward **minus** $\beta\,D_{\mathrm{KL}}(\pi_\theta\|\pi_{\text{ref}})$, which stops the policy from drifting into reward-hacking gibberish and keeps it fluent; Direct Preference Optimization starts from the fact that this objective's optimum is $\pi^*(y\mid x) \propto \pi_{\text{ref}}(y\mid x)\,e^{r(x,y)/\beta}$.`,
    pipeline: [
      { stage: 'Sample', detail: t`Generate a response $y$ from the current policy $\pi_\theta$ for prompt $x$, keeping per-token log-probabilities.` },
      { stage: 'Reference log-probs', detail: t`Score the same tokens under the frozen reference (SFT) model $\pi_{\text{ref}}$.` },
      { stage: 'Per-token KL', detail: t`Estimate $\log\pi_\theta(y_t\mid\cdot) - \log\pi_{\text{ref}}(y_t\mid\cdot)$ at each token; its expectation is the KL.` },
      { stage: 'Shaped reward', detail: t`Reward $= r_{\text{RM}}(x,y) - \beta\sum_t \text{KL}_t$; tune $\beta$ (or adapt it to hit a target KL).` },
      { stage: 'Update', detail: t`Optimise with PPO (or derive the DPO loss and skip sampling). The KL term is why tuned models stay close to the pre-trained distribution.` },
    ],
    code: {
      language: 'python',
      caption: 'KL-shaped rewards for RLHF (per-token estimator)',
      source: t`
import torch

def kl_shaped_rewards(logp_policy, logp_ref, rm_score, beta=0.05):
    """logp_*: [batch, T] log-probs of sampled tokens; rm_score: [batch] reward-model scores."""
    kl = logp_policy - logp_ref                  # unbiased per-token estimate of KL(pi || ref)
    rewards = -beta * kl                         # penalty at every token
    rewards[:, -1] += rm_score                   # task reward at the final token
    return rewards, kl.sum(-1).mean()            # also log the sequence-level KL
`,
    },
  },
  viz: 'kl',
  vizCaption: t`Left mode: two Gaussians, their KL in both directions (closed form and numerical), and the integrand $p\log(p/q)$ whose net area is KL. Right mode: fitting one Gaussian to two modes — forward KL covers both, reverse KL picks one.`,
  videos: [
    { id: 'SxGYPqCgJWM', title: 'Intuitively Understanding the KL Divergence' },
    { id: 'LJwtEaP2xKA', title: 'Explaining the Kullback–Leibler divergence through secret codes' },
  ],
  references: [
    { label: 'Kullback, S. & Leibler, R. A. (1951). On Information and Sufficiency. Ann. Math. Statist. 22(1).', url: 'https://doi.org/10.1214/aoms/1177729694', kind: 'paper' },
    { label: 'Ouyang et al. (2022). Training language models to follow instructions with human feedback.', url: 'https://arxiv.org/abs/2203.02155', kind: 'paper' },
    { label: 'Rafailov et al. (2023). Direct Preference Optimization.', url: 'https://arxiv.org/abs/2305.18290', kind: 'paper' },
    { label: 'Hinton, Vinyals & Dean (2015). Distilling the Knowledge in a Neural Network.', url: 'https://arxiv.org/abs/1503.02531', kind: 'paper' },
    { label: 'Kingma & Welling (2013). Auto-Encoding Variational Bayes.', url: 'https://arxiv.org/abs/1312.6114', kind: 'paper' },
    { label: 'Schulman et al. (2017). Proximal Policy Optimization Algorithms.', url: 'https://arxiv.org/abs/1707.06347', kind: 'paper' },
  ],
  related: ['shannon-source-coding', 'softmax-gibbs-variational-principle', 'bayes-theorem'],
};

export default entry;
