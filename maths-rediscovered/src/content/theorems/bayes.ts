import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'bayes-theorem',
  catalog: 'MR-001',
  title: "Bayes' Theorem",
  aka: ['Bayes’ rule', 'inverse probability'],
  status: 'proven',
  year: 1763,
  authors: ['Thomas Bayes', 'Richard Price', 'Pierre-Simon Laplace'],
  domains: ['probability', 'llm-inference', 'llm-training'],
  oneLiner: t`How to update a belief when evidence arrives: the posterior is the prior re-weighted by how well each hypothesis predicted what you saw.`,
  statement: t`P(H \mid E) \;=\; \frac{P(E \mid H)\,P(H)}{P(E)} \;=\; \frac{P(E \mid H)\,P(H)}{\sum_{h} P(E \mid h)\,P(h)}`,
  statementNote: t`Equivalently, in odds form: posterior odds = likelihood ratio × prior odds, i.e. $\frac{P(H\mid E)}{P(\neg H\mid E)} = \frac{P(E\mid H)}{P(E\mid \neg H)}\cdot\frac{P(H)}{P(\neg H)}$.`,
  intuition: t`Picture every possible world as a patch of area. The prior says how much area each hypothesis owns. Observing evidence deletes every world in which that evidence would not have occurred; what survives is re-normalised to total area 1. Hypotheses that predicted the evidence well keep more of their area.

The rule's most practical lesson is the **base rate**. A detector that is 95% sensitive with a 4% false-positive rate sounds excellent, but if only 2% of inputs are truly positive, a flag is right only about a third of the time. The live diagram makes this visible: shrink the prior and watch the red slice of the posterior bar collapse.`,
  history: {
    summary: t`The Reverend Thomas Bayes, a Presbyterian minister and amateur mathematician, worked out how to infer the probability of a cause from an observed effect, but never published it. After his death in 1761 his friend Richard Price edited and extended the manuscript and read it to the Royal Society; it appeared in the *Philosophical Transactions* in 1763 as “An Essay towards solving a Problem in the Doctrine of Chances”.

Pierre-Simon Laplace rediscovered the principle independently in 1774 and turned it into a general tool, applying it to astronomy, demography and jurisprudence in his *Théorie analytique des probabilités* (1812). The twentieth century saw the rule's reputation swing: frequentist statisticians criticised the subjectivity of priors, while Alan Turing's team at Bletchley Park used sequential Bayesian scoring (“bans”) to break Enigma traffic. Cheap computation and Markov chain Monte Carlo made full Bayesian inference practical from the 1990s on.`,
    timeline: [
      { year: '1763', event: "Price publishes Bayes' essay posthumously in the *Philosophical Transactions of the Royal Society*." },
      { year: '1774', event: 'Laplace independently states the rule of inverse probability.' },
      { year: '1812', event: "Laplace's *Théorie analytique des probabilités* makes Bayesian reasoning a working method." },
      { year: '1940s', event: 'Turing and I. J. Good use Bayes factors (“bans”) to weigh evidence against Enigma settings.' },
      { year: '1998–2002', event: 'Naive Bayes spam filters (Sahami et al.; Graham’s “A Plan for Spam”) bring the rule to every inbox.' },
      { year: '2012', event: 'Bayesian optimisation (Snoek, Larochelle & Adams) becomes a standard way to tune neural-network hyper-parameters.' },
      { year: '2021', event: 'Classifier guidance in diffusion models adds $\\nabla\\log p(y\\mid x)$ to $\\nabla\\log p(x)$ — Bayes’ rule in gradient form.' },
    ],
  },
  uses: [
    { area: 'Diagnostics & detectors', detail: t`Converting a test's sensitivity and specificity into the probability a flagged case is real — for medical tests, fraud alerts, and AI-content or hallucination detectors alike.` },
    { area: 'Spam & content filtering', detail: t`Naive Bayes multiplies per-word likelihood ratios to score messages; still a strong, cheap baseline for text classification.` },
    { area: 'Hyper-parameter search', detail: t`Bayesian optimisation keeps a posterior (usually a Gaussian process) over validation loss and picks the next trial where expected improvement is highest.` },
    { area: 'Tracking & navigation', detail: t`The Kalman filter is Bayes' rule for Gaussians, run once per time step — the backbone of GPS, robotics and some trading signal filters.` },
    { area: 'A/B testing', detail: t`Beta-binomial posteriors give the probability that variant B beats A, and drive Thompson sampling for adaptive experiments.` },
  ],
  proof: {
    approach: t`The theorem follows in two lines from the definition of conditional probability; the denominator is then expanded with the law of total probability.`,
    steps: [
      {
        title: 'Define conditional probability',
        body: t`For events with $P(E) > 0$, conditional probability is defined by $P(H \mid E) = \dfrac{P(H \cap E)}{P(E)}$, and likewise $P(E \mid H) = \dfrac{P(E \cap H)}{P(H)}$ when $P(H)>0$.`,
      },
      {
        title: 'Write the joint probability two ways',
        body: t`Rearranging both definitions gives the same joint probability: $P(H \cap E) = P(H\mid E)\,P(E) = P(E\mid H)\,P(H)$. Dividing by $P(E)$ yields $P(H\mid E) = P(E\mid H)P(H)/P(E)$.`,
      },
      {
        title: 'Expand the evidence',
        body: t`If $h_1,\dots,h_m$ partition the space, then $E = \bigcup_i (E\cap h_i)$ disjointly, so $P(E) = \sum_i P(E\cap h_i) = \sum_i P(E\mid h_i)P(h_i)$. Substituting gives the second form of the statement.`,
      },
      {
        title: 'Odds form',
        body: t`Dividing the statement for $H$ by the statement for $\neg H$ cancels $P(E)$: $\dfrac{P(H\mid E)}{P(\neg H\mid E)} = \dfrac{P(E\mid H)}{P(E\mid\neg H)}\cdot\dfrac{P(H)}{P(\neg H)}$. Taking logs turns sequential updating into addition of log-likelihood ratios — exactly how Turing's “bans” and Naive Bayes classifiers work.`,
      },
    ],
    remark: t`For densities the same argument holds with $p(\theta\mid x) = p(x\mid\theta)p(\theta)/\int p(x\mid\theta')p(\theta')\,d\theta'$; the denominator (the *evidence* or marginal likelihood) is usually the hard part, which is why MCMC and variational inference exist.`,
  },
  inAI: {
    summary: t`Large language models are trained to output a conditional distribution $p(\text{next token}\mid\text{context})$, and many systems around them are explicit Bayesian computations. A clear production example is **guarded generation**: a safety or hallucination classifier scores each candidate response, and the decision threshold must account for base rates or the system drowns in false alarms. In image and video diffusion models, Bayes' rule appears in gradient form: $\nabla_x \log p(x\mid y) = \nabla_x \log p(x) + \nabla_x\log p(y\mid x)$, which is how classifier (and, implicitly, classifier-free) guidance steers generation toward a prompt.`,
    pipeline: [
      { stage: 'Prior', detail: t`Estimate the base rate $P(H)$ — e.g. the fraction of responses that are actually unsafe, measured on a labelled sample of real traffic.` },
      { stage: 'Likelihood', detail: t`Measure the classifier's true-positive rate $P(E\mid H)$ and false-positive rate $P(E\mid\neg H)$ on held-out data.` },
      { stage: 'Posterior', detail: t`Combine them: the probability a flagged response is truly unsafe. Low base rates make even strong detectors produce mostly false alarms.` },
      { stage: 'Decision', detail: t`Choose the threshold that minimises expected cost (blocking good answers vs. letting bad ones through) under the posterior, not under raw classifier scores.` },
      { stage: 'Guidance (diffusion)', detail: t`At each denoising step add the gradient of $\log p(y\mid x)$ to the model's score, sampling from the posterior over images given the text $y$.` },
    ],
    code: {
      language: 'python',
      caption: 'Posterior for a flagged output, in probability and log-odds form',
      source: t`
import math

def posterior(prior, tpr, fpr):
    """P(H | flagged) for a detector with sensitivity tpr and false-positive rate fpr."""
    evidence = prior * tpr + (1 - prior) * fpr
    return prior * tpr / evidence

def log_odds_update(prior, *likelihood_ratios):
    """Sequential Bayes: add log-likelihood ratios to the prior log-odds."""
    lo = math.log(prior / (1 - prior)) + sum(math.log(lr) for lr in likelihood_ratios)
    return 1 / (1 + math.exp(-lo))

print(posterior(0.02, 0.95, 0.04))               # ≈ 0.326 — two thirds of flags are false
print(log_odds_update(0.02, 0.95 / 0.04, 8.0))   # a second independent signal (LR = 8) → ≈ 0.79
`,
    },
  },
  viz: 'bayes',
  vizCaption: t`Area diagram: the unit square is split by the prior; column heights are the likelihoods. The posterior is the red share of all shaded area — compare it with the sensitivity to see the base-rate effect.`,
  videos: [
    { id: 'HZGCoVF3YvM', title: 'Bayes theorem, the geometry of changing beliefs', channel: '3Blue1Brown' },
    { id: 'U_85TaXbeIo', title: "The quick proof of Bayes' theorem", channel: '3Blue1Brown' },
  ],
  references: [
    { label: 'Bayes, T. & Price, R. (1763). An Essay towards solving a Problem in the Doctrine of Chances. Phil. Trans. R. Soc. 53, 370–418.', url: 'https://doi.org/10.1098/rstl.1763.0053', kind: 'paper' },
    { label: 'Snoek, Larochelle & Adams (2012). Practical Bayesian Optimization of Machine Learning Algorithms.', url: 'https://arxiv.org/abs/1206.2944', kind: 'paper' },
    { label: 'Dhariwal & Nichol (2021). Diffusion Models Beat GANs on Image Synthesis (classifier guidance).', url: 'https://arxiv.org/abs/2105.05233', kind: 'paper' },
    { label: "Xie et al. (2021). An Explanation of In-context Learning as Implicit Bayesian Inference.", url: 'https://arxiv.org/abs/2111.02080', kind: 'paper' },
    { label: '3Blue1Brown — Bayes theorem lesson (written companion).', url: 'https://www.3blue1brown.com/lessons/bayes-theorem', kind: 'notes' },
    { label: "Bayes' theorem — Wikipedia.", url: "https://en.wikipedia.org/wiki/Bayes'_theorem", kind: 'encyclopedia' },
  ],
  related: ['kl-divergence-gibbs-inequality', 'hoeffding-inequality', 'ucb-bandit-regret'],
};

export default entry;
