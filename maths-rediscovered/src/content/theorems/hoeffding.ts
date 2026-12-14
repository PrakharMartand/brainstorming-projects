import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'hoeffding-inequality',
  catalog: 'MR-003',
  title: "Hoeffding's Inequality",
  aka: ['Chernoff–Hoeffding bound', 'concentration of measure for bounded variables'],
  status: 'proven',
  year: 1963,
  authors: ['Wassily Hoeffding'],
  domains: ['probability', 'llm-training', 'reinforcement-learning'],
  oneLiner: t`An average of $n$ bounded, independent quantities is within $\varepsilon$ of its mean except with probability at most $2e^{-2n\varepsilon^2}$ — no other assumptions required.`,
  statement: t`X_i \in [a_i,b_i] \text{ independent},\ S_n=\sum_{i=1}^n X_i:\qquad \Pr\big(|S_n - \mathbb E S_n| \ge t\big) \;\le\; 2\exp\!\Big(-\frac{2t^2}{\sum_{i}(b_i-a_i)^2}\Big)`,
  statementNote: t`For variables in $[0,1]$ and the sample mean: $\Pr(|\bar X_n - \mu| \ge \varepsilon) \le 2e^{-2n\varepsilon^2}$, i.e. with probability $\ge 1-\delta$, $|\bar X_n-\mu| \le \sqrt{\ln(2/\delta)/(2n)}$.`,
  intuition: t`The central limit theorem says an average is *approximately* Gaussian for large $n$; Hoeffding gives a guarantee that holds for every $n$ and every distribution on a bounded range. The deviation probability falls exponentially in $n\varepsilon^2$: each extra sample buys a constant factor of confidence.

The price of universality is conservatism. The bound must cover the worst bounded distribution (a fair coin on $\{0,1\}$), so for a model that is 95% accurate it is looser than a variance-aware bound such as Bernstein's.`,
  history: {
    summary: t`Bounding tail probabilities by exponential moments goes back to Sergei Bernstein in the 1920s and was systematised by Herman Chernoff (1952). Wassily Hoeffding — a Finnish-born statistician who worked in Berlin and then at the University of North Carolina — published the clean bounded-variable version in the *Journal of the American Statistical Association* in 1963, together with Hoeffding's lemma on the moment generating function of a bounded variable. Azuma (1967) extended it to martingales, and McDiarmid (1989) to general functions with bounded differences; together they underpin modern learning theory.`,
    timeline: [
      { year: '1924', event: 'Bernstein develops exponential-moment inequalities for sums.' },
      { year: '1952', event: 'Chernoff introduces the optimised exponential bound now named after him.' },
      { year: '1963', event: 'Hoeffding publishes “Probability inequalities for sums of bounded random variables”.' },
      { year: '1967', event: 'Azuma extends the bound to martingale differences.' },
      { year: '1984', event: "Valiant's PAC learning framework turns such bounds into sample-complexity guarantees." },
      { year: '2002', event: 'Auer, Cesa-Bianchi & Fischer derive the UCB1 exploration bonus directly from Hoeffding.' },
    ],
  },
  uses: [
    { area: 'Generalisation bounds', detail: t`For a finite hypothesis class $\mathcal H$, Hoeffding plus a union bound gives: with probability $1-\delta$, every $h$ has $|\text{train error} - \text{test error}| \le \sqrt{\ln(2|\mathcal H|/\delta)/(2n)}$.` },
    { area: 'Benchmark sizing', detail: t`How many questions are needed to pin an accuracy down to ±1 point with 95% confidence? $n \ge \ln(40)/(2\cdot 0.01^2) \approx 18{,}445$.` },
    { area: 'Bandits & exploration', detail: t`The UCB1 bonus $\sqrt{2\ln t / n_i}$ is a Hoeffding confidence radius; so is the exploration term in MCTS.` },
    { area: 'Randomised algorithms', detail: t`Sampling-based estimators (sketches, Monte Carlo, approximate counting) quote Hoeffding bounds for their worst-case accuracy.` },
    { area: 'Early stopping of experiments', detail: t`Sequential tests and racing algorithms stop sampling a candidate once its Hoeffding interval separates from the leader.` },
  ],
  proof: {
    approach: t`The Chernoff method: apply Markov's inequality to $e^{\lambda S_n}$, bound each factor's moment generating function with Hoeffding's lemma, then optimise over $\lambda$.`,
    steps: [
      {
        title: 'Exponentiate and apply Markov',
        body: t`For any $\lambda>0$, $\Pr(S_n - \mathbb E S_n \ge t) = \Pr\big(e^{\lambda(S_n-\mathbb E S_n)} \ge e^{\lambda t}\big) \le e^{-\lambda t}\,\mathbb E\, e^{\lambda(S_n - \mathbb E S_n)}$.`,
      },
      {
        title: 'Factorise by independence',
        body: t`$\mathbb E\, e^{\lambda(S_n-\mathbb E S_n)} = \prod_{i=1}^n \mathbb E\, e^{\lambda(X_i - \mathbb E X_i)}$.`,
      },
      {
        title: "Hoeffding's lemma",
        body: t`If $Y\in[a,b]$ with $\mathbb E Y = 0$, then $\mathbb E e^{\lambda Y} \le e^{\lambda^2(b-a)^2/8}$. *Proof sketch:* by convexity of $e^{\lambda y}$ on $[a,b]$, $e^{\lambda Y} \le \frac{b-Y}{b-a}e^{\lambda a} + \frac{Y-a}{b-a}e^{\lambda b}$. Taking expectations gives $e^{L(h)}$ with $h=\lambda(b-a)$ and $L(h) = -hp + \ln(1-p+pe^{h})$, $p = -a/(b-a)$. One checks $L(0)=L'(0)=0$ and $L''(h)\le 1/4$, so Taylor's theorem gives $L(h)\le h^2/8$.`,
      },
      {
        title: 'Combine and optimise',
        body: t`Thus $\Pr(S_n-\mathbb E S_n\ge t)\le \exp\!\big(-\lambda t + \tfrac{\lambda^2}{8}\sum_i (b_i-a_i)^2\big)$. The exponent is minimised at $\lambda = 4t/\sum_i(b_i-a_i)^2$, giving $\exp(-2t^2/\sum_i(b_i-a_i)^2)$.`,
      },
      {
        title: 'Two-sided bound',
        body: t`Apply the same argument to $-X_i$ for the lower tail and add the two probabilities to get the factor 2.`,
      },
    ],
  },
  inAI: {
    summary: t`Hoeffding is the workhorse behind “how much data is enough?” questions throughout AI engineering: how many prompts to evaluate before shipping, how many rollouts to average in reinforcement learning from verifiable rewards, how many samples a best-of-$n$ verifier needs, and how wide the optimism bonus should be when a search algorithm (MCTS, bandit-based routing between models) decides which branch to explore next.`,
    pipeline: [
      { stage: 'Pick tolerance', detail: t`Decide the accuracy margin $\varepsilon$ that matters (e.g. 2 points) and the acceptable failure probability $\delta$ (e.g. 1%).` },
      { stage: 'Size the sample', detail: t`Solve $2e^{-2n\varepsilon^2}\le\delta$: $n \ge \ln(2/\delta)/(2\varepsilon^2)$ — here about 6,600 graded prompts.` },
      { stage: 'Account for many comparisons', detail: t`Comparing $k$ checkpoints? Replace $\delta$ by $\delta/k$ (union bound): the cost grows only like $\ln k$.` },
      { stage: 'Exploration bonus', detail: t`Inside search, treat each option's mean reward with a Hoeffding radius $\sqrt{\ln(1/\delta_t)/(2n_i)}$ and pick the most optimistic.` },
    ],
    code: {
      language: 'python',
      caption: 'Sample size and confidence radius from Hoeffding',
      source: t`
import math

def n_needed(eps, delta, comparisons=1):
    return math.ceil(math.log(2 * comparisons / delta) / (2 * eps ** 2))

def radius(n, delta):
    return math.sqrt(math.log(2 / delta) / (2 * n))

print(n_needed(0.02, 0.01))                  # 6,623 prompts for ±2 pts at 99%
print(n_needed(0.02, 0.01, comparisons=20))  # 10,367 when picking the best of 20 checkpoints
print(radius(1000, 0.05))                    # ±0.043 on a 1,000-question benchmark
`,
    },
  },
  viz: 'hoeffding',
  vizCaption: t`Forty simulated evaluations of a model with true accuracy $p$, each run to 1,000 questions. The green band is the Hoeffding radius; at any fixed $n$, at most a $\delta$ fraction of runs may leave it — in practice, almost none do.`,
  videos: [
    { id: 'lsYPC0MuLJA', title: "A Visual Introduction to Hoeffding's Inequality — Statistical Learning Theory" },
    { id: 'MWcO8ZTOQQQ', title: "S18.3 Hoeffding's Inequality", channel: 'MIT OpenCourseWare' },
  ],
  references: [
    { label: 'Hoeffding, W. (1963). Probability Inequalities for Sums of Bounded Random Variables. JASA 58(301), 13–30.', url: 'https://doi.org/10.1080/01621459.1963.10500830', kind: 'paper' },
    { label: 'Auer, Cesa-Bianchi & Fischer (2002). Finite-time Analysis of the Multiarmed Bandit Problem. Machine Learning 47.', url: 'https://doi.org/10.1023/A:1013689704352', kind: 'paper' },
    { label: 'Boucheron, Lugosi & Massart (2013). Concentration Inequalities: A Nonasymptotic Theory of Independence. OUP.', url: 'https://doi.org/10.1093/acprof:oso/9780199535255.001.0001', kind: 'book' },
    { label: "Hoeffding's inequality — Wikipedia.", url: "https://en.wikipedia.org/wiki/Hoeffding's_inequality", kind: 'encyclopedia' },
  ],
  related: ['central-limit-theorem', 'ucb-bandit-regret', 'johnson-lindenstrauss-lemma'],
};

export default entry;
