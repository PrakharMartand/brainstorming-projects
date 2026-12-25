import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'universal-approximation-theorem',
  catalog: 'MR-008',
  title: 'Universal Approximation Theorem',
  aka: ['Cybenko–Hornik theorem', 'density of neural networks'],
  status: 'proven',
  year: 1989,
  yearLabel: '1989 – 1993',
  authors: ['George Cybenko', 'Kurt Hornik', 'Maxwell Stinchcombe', 'Halbert White', 'Moshe Leshno', 'Allan Pinkus'],
  domains: ['llm-training', 'optimization'],
  oneLiner: t`A neural network with a single hidden layer and any non-polynomial activation can approximate any continuous function on a bounded region as closely as you like — given enough neurons.`,
  statement: t`\begin{gathered}\sigma \in C(\mathbb R)\ \text{not a polynomial},\quad K\subset\mathbb R^d \text{ compact},\quad f\in C(K),\quad \varepsilon>0 \\ \Longrightarrow\quad \exists\, N, a_i, b_i, w_i:\ \sup_{x\in K}\Big|f(x) - \sum_{i=1}^N a_i\,\sigma(w_i^\top x + b_i)\Big| < \varepsilon\end{gathered}`,
  statementNote: t`Cybenko (1989) proved it for sigmoidal $\sigma$; Hornik, Stinchcombe & White (1989) for squashing functions; Leshno, Lin, Pinkus & Schocken (1993) showed “non-polynomial” is exactly the right condition.`,
  intuition: t`A steep sigmoid is almost a step. Shift it to any position and scale it to any height, and a sum of such steps can trace out any staircase — and a fine enough staircase follows any continuous curve. In higher dimensions, the same trick works on “ridges” $\sigma(w^\top x + b)$ pointing in many directions.

The theorem is an existence result. It says nothing about how many neurons are needed (sometimes exponentially many), nor whether gradient descent will find the weights. That is why the field moved to deep networks: depth can represent many functions with exponentially fewer units than width alone.`,
  history: {
    summary: t`The question of whether superpositions of simple functions can represent arbitrary ones goes back to Hilbert's thirteenth problem; Kolmogorov and Arnold showed in 1957 that every continuous function of several variables is a finite composition of continuous one-variable functions and addition. In 1989 three groups — George Cybenko; Kurt Hornik, Maxwell Stinchcombe and Halbert White; and Ken-Ichi Funahashi — independently proved that one-hidden-layer feedforward networks are dense in the continuous functions. Hornik (1991) showed the activation's shape barely matters, and Leshno, Lin, Pinkus and Schocken (1993) pinned down the exact condition. Barron (1993) gave approximation rates that avoid the curse of dimensionality for functions with bounded Fourier moments; later work established universality for deep narrow networks and for transformers acting on sequences.`,
    timeline: [
      { year: '1957', event: 'Kolmogorov–Arnold representation theorem.' },
      { year: '1989', event: 'Cybenko; Hornik, Stinchcombe & White; Funahashi — universality of one-hidden-layer networks.' },
      { year: '1991', event: 'Hornik: universality depends on the architecture, not the specific activation.' },
      { year: '1993', event: 'Leshno et al.: non-polynomial activation is necessary and sufficient. Barron gives dimension-free rates.' },
      { year: '2017', event: 'Lu et al.: width-bounded deep ReLU networks are universal.' },
      { year: '2019', event: 'Yun et al.: transformers are universal approximators of sequence-to-sequence functions.' },
      { year: '2024', event: 'Kolmogorov–Arnold Networks revisit the 1957 theorem as an architecture.' },
    ],
  },
  uses: [
    { area: 'Justifying function approximation', detail: t`Value functions in RL, policies, surrogate models in science and pricing functions in finance are fitted with networks because they can represent the target at all.` },
    { area: 'Transformer feed-forward blocks', detail: t`Each transformer layer applies a two-layer MLP to every token; these blocks hold roughly two-thirds of a model's parameters.` },
    { area: 'Physics-informed networks', detail: t`PINNs approximate solutions of PDEs (fluid flow, option pricing) by networks trained to satisfy the equation.` },
    { area: 'Architecture design', detail: t`Depth-separation results built on this line of work explain why deep, not just wide, networks are used.` },
  ],
  proof: {
    approach: t`We give a complete constructive proof in one dimension with sigmoidal $\sigma$ (the setting of the live diagram), then explain how ridge functions lift it to $\mathbb R^d$.`,
    steps: [
      {
        title: 'Uniform continuity → a staircase',
        body: t`Let $K=[0,1]$ and $\varepsilon>0$. Since $f$ is uniformly continuous, choose $N$ with $|f(x)-f(y)|<\varepsilon/2$ whenever $|x-y|\le 1/N$. Put knots $x_i = i/N$ and define the step function $s(x) = f(x_0) + \sum_{i=1}^N \big(f(x_i)-f(x_{i-1})\big)\,\mathbf 1[x\ge t_i]$ with $t_i$ the midpoint of $[x_{i-1},x_i]$. On each cell $s$ equals $f$ at a point within $1/N$, so $\|f-s\|_\infty \le \varepsilon/2$.`,
      },
      {
        title: 'Replace each step by a steep sigmoid',
        body: t`A sigmoidal $\sigma$ has $\sigma(z)\to 1$ as $z\to\infty$ and $\to 0$ as $z\to-\infty$. Let $g(x) = f(x_0)+\sum_i (f(x_i)-f(x_{i-1}))\,\sigma(k(x-t_i))$. Away from a window of width $\eta$ around each $t_i$, $|\sigma(k(x-t_i)) - \mathbf 1[x\ge t_i]|\le \delta$ once $k$ is large enough. Since $\sum_i|f(x_i)-f(x_{i-1})|\le N\varepsilon/2$ is finite, the total error outside the windows is at most $\delta N\varepsilon/2$.`,
      },
      {
        title: 'Control the switching windows',
        body: t`Choose $\eta < 1/(2N)$ so windows do not overlap. Inside the window of $t_i$, only the $i$-th term is mid-switch and it moves between $s$'s two neighbouring values, which differ by less than $\varepsilon/2$; all other terms are within $\delta$ of their steps. Choosing $\delta$ small and $k$ large gives $\|s-g\|_\infty < \varepsilon/2$, hence $\|f-g\|_\infty<\varepsilon$. And $g$ is a one-hidden-layer network with $N$ units.`,
      },
      {
        title: t`Lift to $d$ dimensions via ridge functions`,
        body: t`Functions $\cos(w^\top x)$ and $\sin(w^\top x)$ form an algebra that separates points, so by Stone–Weierstrass their linear span is dense in $C(K)$. Each is a ridge function $h(w^\top x)$ of one variable, and step 1–3 approximate $h$ on the bounded interval $\{w^\top x: x\in K\}$ by a sum of $\sigma(k(w^\top x - t))$. Summing gives a one-hidden-layer network approximating $f$ uniformly on $K$.`,
      },
    ],
    remark: t`Cybenko's original proof is non-constructive: if the network span were not dense, Hahn–Banach would give a non-zero measure annihilating every $\sigma(w^\top x+b)$, and he shows sigmoidal functions are “discriminatory”, so no such measure exists. Leshno et al. show polynomials fail because a polynomial of degree $m$ only ever spans polynomials of degree $\le m$.`,
  },
  inAI: {
    summary: t`Every transformer block contains a position-wise MLP: up-project each token's vector by about 4×, apply a non-polynomial activation (GELU or SwiGLU), and project back. The universal approximation theorem is the reason this tiny sub-network can implement arbitrary per-token feature transformations; interpretability research finds these layers behave like key–value memories storing facts and patterns. Scaling width and depth together is the empirical answer to the theorem's open question of “how many neurons”.`,
    pipeline: [
      { stage: 'Normalise', detail: t`RMSNorm or LayerNorm rescales the residual-stream vector $h\in\mathbb R^d$.` },
      { stage: 'Up-project', detail: t`$u = W_1 h$ with $W_1\in\mathbb R^{4d\times d}$ — thousands of ridge directions $w_i^\top h$.` },
      { stage: 'Non-linearity', detail: t`GELU / SwiGLU, smooth non-polynomial activations, so the theorem's hypothesis holds.` },
      { stage: 'Down-project', detail: t`$W_2\,\sigma(u)$ is exactly the theorem's sum $\sum_i a_i\sigma(w_i^\top h + b_i)$, added back to the residual stream.` },
    ],
    code: {
      language: 'python',
      caption: 'A transformer feed-forward block is a one-hidden-layer universal approximator',
      source: t`
import torch.nn as nn
import torch.nn.functional as F

class SwiGLU(nn.Module):
    def __init__(self, d, hidden):
        super().__init__()
        self.w_gate = nn.Linear(d, hidden, bias=False)
        self.w_up = nn.Linear(d, hidden, bias=False)
        self.w_down = nn.Linear(hidden, d, bias=False)   # the a_i in sum_i a_i * sigma(w_i . x)

    def forward(self, x):
        return self.w_down(F.silu(self.w_gate(x)) * self.w_up(x))
`,
    },
  },
  viz: 'universal-approximation',
  vizCaption: t`The constructive proof, live: each hidden unit is a steep sigmoid (thin lines) switching on at a knot with a height equal to the function's jump there. More units and steeper sigmoids drive the worst-case error toward zero — except at a discontinuity, which the theorem never promised to handle.`,
  videos: [
    { id: 'SQeZ2FONQEw', title: 'Universal Approximation Theorem — An intuitive proof using graphs' },
    { id: 'wen3221_3gU', title: 'Universal Approximation Theorem — The Fundamental Building Block of Deep Learning' },
  ],
  references: [
    { label: 'Cybenko, G. (1989). Approximation by superpositions of a sigmoidal function. Math. Control Signals Systems 2.', url: 'https://doi.org/10.1007/BF02551274', kind: 'paper' },
    { label: 'Hornik, Stinchcombe & White (1989). Multilayer feedforward networks are universal approximators. Neural Networks 2(5).', url: 'https://doi.org/10.1016/0893-6080(89)90020-8', kind: 'paper' },
    { label: 'Leshno, Lin, Pinkus & Schocken (1993). Multilayer feedforward networks with a nonpolynomial activation function can approximate any function. Neural Networks 6(6).', url: 'https://doi.org/10.1016/S0893-6080(05)80131-5', kind: 'paper' },
    { label: 'Yun et al. (2019). Are Transformers universal approximators of sequence-to-sequence functions?', url: 'https://arxiv.org/abs/1912.10077', kind: 'paper' },
    { label: 'Geva et al. (2020). Transformer Feed-Forward Layers Are Key-Value Memories.', url: 'https://arxiv.org/abs/2012.14913', kind: 'paper' },
    { label: 'Nielsen, M. Neural Networks and Deep Learning, ch. 4: A visual proof that neural nets can compute any function.', url: 'http://neuralnetworksanddeeplearning.com/chap4.html', kind: 'book' },
  ],
  related: ['backpropagation-chain-rule', 'gradient-descent-convergence', 'eckart-young-mirsky'],
};

export default entry;
