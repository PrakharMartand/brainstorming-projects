import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'gradient-descent-convergence',
  catalog: 'MR-010',
  title: 'Convergence of Gradient Descent',
  aka: ['descent lemma', 'O(1/k) rate for smooth convex functions', 'linear convergence under strong convexity'],
  status: 'proven',
  year: 1983,
  yearLabel: '1847 – 1983',
  authors: ['Augustin-Louis Cauchy', 'Herbert Robbins', 'Sutton Monro', 'Boris Polyak', 'Yurii Nesterov'],
  domains: ['optimization', 'llm-training'],
  oneLiner: t`With a step size no larger than $1/L$, gradient descent on a smooth convex function closes the optimality gap at rate $1/k$ — and geometrically fast if the function is strongly convex.`,
  statement: t`f \text{ convex},\ \nabla f\ L\text{-Lipschitz},\ x_{k+1} = x_k - \tfrac1L\nabla f(x_k) \;\Longrightarrow\; f(x_k) - f^\star \;\le\; \frac{L\,\|x_0 - x^\star\|^2}{2k}`,
  statementNote: t`If additionally $f$ is $\mu$-strongly convex: $\|x_k - x^\star\|^2 \le (1-\mu/L)^k\,\|x_0-x^\star\|^2$. Step sizes $\eta > 2/L$ can diverge; Nesterov's accelerated method improves $1/k$ to $1/k^2$, which is optimal for first-order methods.`,
  intuition: t`The gradient points uphill, so stepping against it lowers the function — provided the step is short enough that the slope does not change much along the way. $L$ measures how fast the slope can change (the steepest curvature), so $1/L$ is the largest “safe” step.

The trouble comes when curvatures differ wildly across directions: the condition number $\kappa = L/\mu$. The step size is capped by the steepest direction, so progress along the flattest direction crawls at rate $1-1/\kappa$ per step. Momentum, preconditioning (Adam) and normalisation layers all exist to fight this.`,
  history: {
    summary: t`Augustin-Louis Cauchy proposed the method of steepest descent in 1847 to solve systems of equations arising in astronomy. Herbert Robbins and Sutton Monro's 1951 stochastic approximation paper showed that noisy gradient steps converge if step sizes satisfy $\sum\eta_k=\infty$, $\sum\eta_k^2<\infty$ — the theory behind stochastic gradient descent. Boris Polyak introduced heavy-ball momentum (1964), and Yurii Nesterov's 1983 accelerated gradient method achieved the optimal $O(1/k^2)$ rate. Modern deep learning runs adaptive variants — AdaGrad (2011), Adam (2014), AdamW (2017) — on objectives that are far from convex, where the classical analysis serves as a local guide: recent work shows training self-organises to sit near the $2/\eta$ stability threshold.`,
    timeline: [
      { year: '1847', event: 'Cauchy introduces steepest descent.' },
      { year: '1951', event: 'Robbins & Monro: stochastic approximation (the theory of SGD).' },
      { year: '1964', event: 'Polyak’s heavy-ball momentum.' },
      { year: '1983', event: 'Nesterov’s accelerated gradient: $O(1/k^2)$, matching the lower bound.' },
      { year: '2014', event: 'Kingma & Ba introduce Adam.' },
      { year: '2017', event: 'Loshchilov & Hutter decouple weight decay: AdamW, now the default for LLMs.' },
      { year: '2021', event: 'Cohen et al. observe training at the “edge of stability”: sharpness hovers at $2/\\eta$.' },
    ],
  },
  uses: [
    { area: 'Training neural networks', detail: t`Every model is trained by some form of (stochastic, preconditioned, momentum) gradient descent.` },
    { area: 'Statistics', detail: t`Logistic regression, generalised linear models and matrix factorisation are convex or nearly so, where the rates hold exactly.` },
    { area: 'Portfolio optimisation', detail: t`Large mean–variance and risk-parity problems are solved by projected or proximal gradient methods.` },
    { area: 'Signal processing', detail: t`LMS adaptive filters (echo cancellation, equalisers) are online gradient descent on squared error.` },
  ],
  proof: {
    approach: t`Combine the descent lemma (from smoothness) with the first-order convexity inequality, then telescope.`,
    steps: [
      {
        title: 'Descent lemma',
        body: t`$L$-smoothness gives $f(y) \le f(x) + \nabla f(x)^\top(y-x) + \tfrac L2\|y-x\|^2$. With $y = x - \tfrac1L\nabla f(x)$: $f(x^+) \le f(x) - \tfrac{1}{2L}\|\nabla f(x)\|^2$. So each step decreases $f$.`,
      },
      {
        title: 'Convexity',
        body: t`$f(x^\star) \ge f(x) + \nabla f(x)^\top(x^\star - x)$, i.e. $f(x) - f^\star \le \nabla f(x)^\top(x-x^\star)$.`,
      },
      {
        title: 'Combine',
        body: t`Writing $g=\nabla f(x)$: $f(x^+) - f^\star \le g^\top(x-x^\star) - \tfrac{1}{2L}\|g\|^2 = \tfrac L2\big(\|x-x^\star\|^2 - \|x - x^\star - \tfrac1L g\|^2\big) = \tfrac L2\big(\|x-x^\star\|^2 - \|x^+-x^\star\|^2\big)$ (complete the square).`,
      },
      {
        title: 'Telescope',
        body: t`Summing over $i=0,\dots,k-1$: $\sum_{i=1}^{k}\big(f(x_i)-f^\star\big) \le \tfrac L2\|x_0-x^\star\|^2$. Because $f(x_i)$ is non-increasing (step 1), the left side is at least $k\,(f(x_k)-f^\star)$, which gives the claim.`,
      },
      {
        title: 'Strong convexity → linear rate',
        body: t`If $f$ is $\mu$-strongly convex, $f(x)-f^\star \le g^\top(x-x^\star) - \tfrac\mu2\|x-x^\star\|^2$. Repeating step 3 with this sharper inequality yields $\|x^+-x^\star\|^2 \le (1-\mu/L)\|x-x^\star\|^2$, hence geometric convergence.`,
      },
    ],
    remark: t`The same argument with step $\eta$ shows the quadratic $\tfrac12 L y^2$ is updated by $y \leftarrow (1-\eta L)y$, which diverges exactly when $\eta > 2/L$ — the threshold visible in the live diagram and in real training runs.`,
  },
  inAI: {
    summary: t`LLM objectives are non-convex, but the local picture this theorem describes governs practice. The largest curvature $L$ (the “sharpness”) caps the learning rate; warm-up ramps the rate up while sharpness drops early in training; cosine or linear decay shrinks the step so noise averages out (Robbins–Monro); Adam's per-parameter scaling is a diagonal preconditioner that reduces the effective condition number; and hyper-parameter transfer methods such as μP keep the curvature–learning-rate relationship fixed as models grow.`,
    pipeline: [
      { stage: 'Mini-batch gradient', detail: t`An unbiased estimate of $\nabla f$ from a few million tokens; its noise falls like $1/\sqrt{\text{batch}}$.` },
      { stage: 'Clip', detail: t`Rescale if $\|g\|$ exceeds a threshold (often 1.0) to survive rare sharp regions.` },
      { stage: 'Precondition', detail: t`Adam divides by a running RMS of gradients — a cheap diagonal estimate of curvature.` },
      { stage: 'Schedule', detail: t`Linear warm-up for a few thousand steps, then cosine decay to ~10% of peak.` },
      { stage: 'Decoupled weight decay', detail: t`Shrink weights by $\eta\lambda$ each step (AdamW), a proximal step for an $\ell_2$ penalty.` },
    ],
    code: {
      language: 'python',
      caption: 'AdamW update with warm-up + cosine schedule',
      source: t`
import math

def lr_at(step, peak=3e-4, warmup=2000, total=100_000, floor=0.1):
    if step < warmup:
        return peak * step / warmup
    progress = (step - warmup) / (total - warmup)
    return peak * (floor + (1 - floor) * 0.5 * (1 + math.cos(math.pi * progress)))

def adamw_step(p, g, m, v, step, lr, b1=0.9, b2=0.95, eps=1e-8, wd=0.1):
    m = b1 * m + (1 - b1) * g                 # momentum (Polyak / heavy ball)
    v = b2 * v + (1 - b2) * g * g             # running second moment: diagonal curvature proxy
    m_hat, v_hat = m / (1 - b1 ** step), v / (1 - b2 ** step)
    p = p - lr * wd * p                       # decoupled weight decay
    p = p - lr * m_hat / (v_hat ** 0.5 + eps) # preconditioned gradient step
    return p, m, v
`,
    },
  },
  viz: 'gradient-descent',
  vizCaption: t`Gradient descent on $f(x,y)=\tfrac12(\mu x^2 + Ly^2)$. Raise the condition number to see zig-zagging, push $\eta L$ past 2 to see divergence, and switch on momentum. The right panel plots the gap against the theorem's $L\|x_0-x^\star\|^2/2k$ bound (dashed). Click the plot to move the start.`,
  videos: [
    { id: 'IHZwWFHWa-w', title: 'Gradient descent, how neural networks learn', channel: '3Blue1Brown' },
  ],
  references: [
    { label: 'Robbins, H. & Monro, S. (1951). A Stochastic Approximation Method. Ann. Math. Statist. 22(3).', url: 'https://doi.org/10.1214/aoms/1177729586', kind: 'paper' },
    { label: 'Bubeck, S. (2015). Convex Optimization: Algorithms and Complexity.', url: 'https://arxiv.org/abs/1405.4980', kind: 'book' },
    { label: 'Kingma & Ba (2014). Adam: A Method for Stochastic Optimization.', url: 'https://arxiv.org/abs/1412.6980', kind: 'paper' },
    { label: 'Loshchilov & Hutter (2017). Decoupled Weight Decay Regularization (AdamW).', url: 'https://arxiv.org/abs/1711.05101', kind: 'paper' },
    { label: 'Cohen et al. (2021). Gradient Descent on Neural Networks Typically Occurs at the Edge of Stability.', url: 'https://arxiv.org/abs/2103.00065', kind: 'paper' },
    { label: 'Yang et al. (2022). Tensor Programs V: Tuning Large Neural Networks via Zero-Shot Hyperparameter Transfer (μP).', url: 'https://arxiv.org/abs/2203.03466', kind: 'paper' },
  ],
  related: ['backpropagation-chain-rule', 'bellman-banach-fixed-point', 'universal-approximation-theorem'],
};

export default entry;
