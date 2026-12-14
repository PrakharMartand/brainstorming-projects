import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'central-limit-theorem',
  catalog: 'MR-002',
  title: 'Central Limit Theorem',
  aka: ['Lindeberg–Lévy CLT', 'de Moivre–Laplace theorem'],
  status: 'proven',
  year: 1922,
  yearLabel: '1733 – 1922',
  authors: ['Abraham de Moivre', 'Pierre-Simon Laplace', 'Aleksandr Lyapunov', 'Jarl Lindeberg', 'Paul Lévy'],
  domains: ['probability', 'llm-training'],
  oneLiner: t`Add up many independent random effects and, whatever their individual shape, the total is approximately bell-shaped — with a width that shrinks like $1/\sqrt{n}$.`,
  statement: t`X_1, X_2, \dots \ \text{i.i.d.},\ \ \mathbb E X_i = \mu,\ \operatorname{Var} X_i = \sigma^2 < \infty \;\Longrightarrow\; \frac{\sqrt n\,(\bar X_n - \mu)}{\sigma} \xrightarrow{\ d\ } \mathcal N(0,1)`,
  statementNote: t`Quantitatively (Berry–Esseen): $\sup_x |F_n(x) - \Phi(x)| \le C\,\rho/(\sigma^3\sqrt n)$ with $\rho = \mathbb E|X-\mu|^3$ and $C < 0.4748$.`,
  intuition: t`Each new term nudges the running sum a little, independently of the others. The particular shape of each nudge — lopsided, discrete, heavy on one side — washes out because only two numbers survive the averaging: the mean and the variance. The Gaussian is the unique shape that is stable under this “add and rescale” operation, so it is where every finite-variance sum ends up.

The practical payoff is the $1/\sqrt n$ law: to halve the error bar on an average, you need four times as many samples.`,
  history: {
    summary: t`Abraham de Moivre showed in 1733 that the number of heads in many fair coin tosses follows a bell curve, inventing the normal approximation to the binomial. Laplace extended it to arbitrary success probabilities and, in 1810–1812, to sums of more general errors, which made the normal distribution the standard model of measurement error. Rigorous general versions came a century later: Lyapunov (1901) under a moment condition, Lindeberg (1922) under his famous condition, and Lévy and Feller in the 1930s characterising exactly when the theorem holds. George Pólya named it the *zentraler Grenzwertsatz* — “central” because of its central importance — in 1920.`,
    timeline: [
      { year: '1733', event: 'De Moivre approximates binomial probabilities with the normal curve for fair coins.' },
      { year: '1812', event: 'Laplace generalises the result; the normal law becomes the theory of errors.' },
      { year: '1901', event: 'Lyapunov proves a general CLT using characteristic functions.' },
      { year: '1920', event: 'Pólya coins the name “central limit theorem”.' },
      { year: '1922', event: 'Lindeberg gives the condition still used in modern texts.' },
      { year: '1941–42', event: 'Berry and Esseen bound the rate of convergence: error $O(1/\\sqrt n)$.' },
      { year: '2024', event: 'Statistical guidance for LLM evaluations recommends CLT-based standard errors on every benchmark score.' },
    ],
  },
  uses: [
    { area: 'Error bars & A/B tests', detail: t`Standard errors, $z$-tests and confidence intervals for averages all rest on the CLT.` },
    { area: 'Model evaluation', detail: t`A benchmark accuracy is an average over questions, so its uncertainty is $\approx \sqrt{p(1-p)/n}$; two models within that band are not distinguishable.` },
    { area: 'Monte Carlo', detail: t`Simulation estimates (option prices, physics integrals, RL returns) converge at rate $\sigma/\sqrt n$ regardless of dimension.` },
    { area: 'Weight initialisation', detail: t`A pre-activation $\sum_j w_j x_j$ sums many independent terms; the CLT motivates scaling initial weights by $1/\sqrt{\text{fan-in}}$ (Xavier/He) so activations stay $O(1)$.` },
    { area: 'Wide networks', detail: t`In the infinite-width limit a randomly initialised network becomes a Gaussian process — a CLT over hidden units.` },
  ],
  proof: {
    approach: t`The classical proof uses characteristic functions $\varphi_X(t) = \mathbb E\, e^{itX}$, which turn sums of independent variables into products, then invokes Lévy's continuity theorem.`,
    steps: [
      {
        title: 'Standardise',
        body: t`Let $Y_i = (X_i-\mu)/\sigma$, so $\mathbb E Y_i = 0$, $\mathbb E Y_i^2 = 1$, and $Z_n = \sqrt n(\bar X_n - \mu)/\sigma = \frac{1}{\sqrt n}\sum_{i=1}^n Y_i$.`,
      },
      {
        title: 'Characteristic function of the sum',
        body: t`By independence, $\varphi_{Z_n}(t) = \prod_{i=1}^n \varphi_{Y}(t/\sqrt n) = \big[\varphi_Y(t/\sqrt n)\big]^n$.`,
      },
      {
        title: 'Second-order expansion',
        body: t`Because $\mathbb E Y^2 < \infty$, $\varphi_Y$ is twice differentiable at 0 with $\varphi_Y(s) = 1 + i s\,\mathbb E Y - \tfrac{s^2}{2}\mathbb E Y^2 + o(s^2) = 1 - \tfrac{s^2}{2} + o(s^2)$.`,
      },
      {
        title: 'Take the limit',
        body: t`Hence $\varphi_{Z_n}(t) = \big(1 - \tfrac{t^2}{2n} + o(1/n)\big)^n \to e^{-t^2/2}$ for every fixed $t$, using $(1 + a_n/n)^n \to e^{a}$ when $a_n \to a$. And $e^{-t^2/2}$ is exactly the characteristic function of $\mathcal N(0,1)$.`,
      },
      {
        title: 'Lévy continuity',
        body: t`Lévy's continuity theorem says pointwise convergence of characteristic functions to a function continuous at 0 implies convergence in distribution. Therefore $Z_n \xrightarrow{d} \mathcal N(0,1)$.`,
      },
    ],
    remark: t`The Lindeberg condition relaxes “identically distributed” to “no single term dominates the variance”. Without finite variance the theorem fails: sums of Cauchy variables never become Gaussian, and heavy-tailed returns in markets are a real-world reminder.`,
  },
  inAI: {
    summary: t`Every number on a model leaderboard is an average, and the CLT is what turns it into a claim with an error bar. It also shapes how networks are built: initialisation schemes are designed so that the sum over thousands of inputs to a neuron has a controlled, roughly Gaussian distribution, and analyses of stochastic gradient descent model the mini-batch gradient as the true gradient plus approximately Gaussian noise whose size falls like $1/\sqrt{B}$.`,
    pipeline: [
      { stage: 'Run the eval', detail: t`Score the model on $n$ questions to get per-question scores $s_i \in [0,1]$ and the mean $\hat p$.` },
      { stage: 'Standard error', detail: t`$\mathrm{SE} = \sqrt{\hat p(1-\hat p)/n}$ (or the sample standard deviation over $\sqrt n$; cluster by passage if questions share context).` },
      { stage: 'Interval', detail: t`Report $\hat p \pm 1.96\,\mathrm{SE}$. For $n=1000$ at 70% accuracy that is about ±2.8 points.` },
      { stage: 'Compare models', detail: t`Use a paired difference on the same questions — its variance is smaller because per-question difficulty cancels.` },
      { stage: 'Size the next eval', detail: t`To detect a 1-point gain with confidence, invert the formula: you need roughly $n \approx 4\cdot 1.96^2\,p(1-p)/0.01^2$ questions — tens of thousands.` },
    ],
    code: {
      language: 'python',
      caption: 'Paired, CLT-based comparison of two models on the same benchmark',
      source: t`
import numpy as np

def compare(scores_a, scores_b):
    a, b = np.asarray(scores_a, float), np.asarray(scores_b, float)
    d = a - b                                  # paired differences per question
    se = d.std(ddof=1) / np.sqrt(len(d))       # CLT standard error of the mean difference
    lo, hi = d.mean() - 1.96 * se, d.mean() + 1.96 * se
    return d.mean(), (lo, hi)

# delta, ci = compare(model_a_correct, model_b_correct)
# If the 95% interval contains 0, the leaderboard gap is not established.
`,
    },
  },
  viz: 'clt',
  vizCaption: t`Five thousand repetitions of “average $n$ draws, then standardise”. Pick a skewed or discrete source and increase $n$: the histogram converges to the red Gaussian, and the measured Kolmogorov–Smirnov distance stays under the Berry–Esseen bound.`,
  videos: [
    { id: 'zeJD6dqJ5lo', title: 'But what is the Central Limit Theorem?', channel: '3Blue1Brown' },
    { id: 'IaSGqQa5O-M', title: 'Convolutions | Why X+Y in probability is a beautiful mess', channel: '3Blue1Brown' },
    { id: 'd_qvLDhkg00', title: 'A pretty reason why Gaussian + Gaussian = Gaussian', channel: '3Blue1Brown' },
  ],
  references: [
    { label: 'Miller, E. (2024). Adding Error Bars to Evals: A Statistical Approach to Language Model Evaluations.', url: 'https://arxiv.org/abs/2411.00640', kind: 'paper' },
    { label: 'Lee et al. (2017). Deep Neural Networks as Gaussian Processes.', url: 'https://arxiv.org/abs/1711.00165', kind: 'paper' },
    { label: 'He et al. (2015). Delving Deep into Rectifiers (He initialisation).', url: 'https://arxiv.org/abs/1502.01852', kind: 'paper' },
    { label: 'Central limit theorem — Wikipedia (history and variants).', url: 'https://en.wikipedia.org/wiki/Central_limit_theorem', kind: 'encyclopedia' },
    { label: 'Berry–Esseen theorem — Wikipedia.', url: 'https://en.wikipedia.org/wiki/Berry%E2%80%93Esseen_theorem', kind: 'encyclopedia' },
  ],
  related: ['hoeffding-inequality', 'bayes-theorem', 'black-scholes-ito'],
};

export default entry;
