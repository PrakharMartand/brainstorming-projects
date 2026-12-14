import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'backpropagation-chain-rule',
  catalog: 'MR-009',
  title: 'Backpropagation & the Cheap Gradient Principle',
  aka: ['reverse-mode automatic differentiation', 'multivariable chain rule', 'Baur–Strassen theorem'],
  status: 'proven',
  year: 1970,
  yearLabel: '1676 / 1970 – 1986',
  authors: ['Gottfried Leibniz', 'Seppo Linnainmaa', 'Paul Werbos', 'David Rumelhart', 'Geoffrey Hinton', 'Ronald Williams'],
  domains: ['llm-training', 'optimization'],
  oneLiner: t`The gradient of a scalar function with respect to millions of inputs costs only a small constant multiple of evaluating the function once — by applying the chain rule backwards.`,
  statement: t`\bar v_i \;=\; \frac{\partial L}{\partial v_i} \;=\; \sum_{j\,:\,i\to j} \bar v_j\,\frac{\partial v_j}{\partial v_i}, \qquad \operatorname{cost}\big(\nabla L\big) \;\le\; c\cdot\operatorname{cost}(L)`,
  statementNote: t`Here $v_1,\dots,v_m$ are the intermediate values of a program computing $L$, in topological order, and $c$ is a small constant independent of the number of inputs (Baur & Strassen 1983 for arithmetic circuits; Griewank & Walther for general programs).`,
  intuition: t`Running a network forward, each intermediate quantity depends on a few earlier ones. Ask the reverse question — “how much does the loss change if this value nudges?” — and the answer for any node is the sum, over the nodes it feeds, of their sensitivity times the local derivative of the connection. Start at the loss (sensitivity 1) and sweep backward once: every node's sensitivity is computed, each edge used exactly once.

Computing the same gradient by perturbing each parameter in turn would take one forward pass per parameter — trillions for a frontier model. Reverse mode takes roughly the cost of two or three.`,
  history: {
    summary: t`The chain rule dates to Leibniz (1676). Reverse accumulation of derivatives for computer programs was described in Seppo Linnainmaa's 1970 master's thesis at the University of Helsinki; control theorists (Kelley 1960, Bryson 1961) had used closely related adjoint methods for trajectory optimisation. Paul Werbos proposed using it to train neural networks in his 1974 Harvard PhD thesis. The 1986 *Nature* paper by Rumelhart, Hinton and Williams demonstrated that backpropagation learns useful internal representations, launching connectionism. Baur and Strassen (1983) proved the constant-factor cost bound for arithmetic circuits. Automatic differentiation frameworks — Theano, TensorFlow, PyTorch, JAX — made it invisible to practitioners.`,
    timeline: [
      { year: '1676', event: 'Leibniz states the chain rule.' },
      { year: '1960–61', event: 'Kelley and Bryson use adjoint (backward) gradient computations in optimal control.' },
      { year: '1970', event: 'Linnainmaa describes reverse-mode automatic differentiation.' },
      { year: '1974', event: 'Werbos proposes backpropagation for neural networks.' },
      { year: '1983', event: 'Baur & Strassen: gradients cost at most a constant times the function.' },
      { year: '1986', event: 'Rumelhart, Hinton & Williams, “Learning representations by back-propagating errors”.' },
      { year: '2016–2018', event: 'PyTorch and JAX make define-by-run reverse mode the default tool.' },
    ],
  },
  uses: [
    { area: 'Training every neural network', detail: t`From CNNs to trillion-parameter transformers, the gradient comes from one backward pass.` },
    { area: 'Scientific computing', detail: t`Adjoint methods compute sensitivities in weather forecasting (4D-Var data assimilation), aerodynamic shape optimisation and seismic imaging.` },
    { area: 'Quantitative finance', detail: t`“Adjoint algorithmic differentiation” computes all the Greeks of a large derivatives book in one pass instead of bumping each input.` },
    { area: 'Differentiable programming', detail: t`Physics simulators, renderers and probabilistic programs are differentiated end-to-end for calibration and inverse design.` },
  ],
  proof: {
    approach: t`Model the computation as a directed acyclic graph and prove the backward recursion by induction in reverse topological order; the cost bound follows from counting edge visits.`,
    steps: [
      {
        title: 'Computational graph',
        body: t`Write $L$'s computation as $v_1,\dots,v_n$ (inputs) followed by $v_j = \phi_j(v_{\text{pa}(j)})$ for $j=n+1,\dots,m$, with $v_m = L$ and each $\phi_j$ an elementary operation with known partial derivatives.`,
      },
      {
        title: 'Chain rule as a recursion',
        body: t`Treat $L$ as a function of $v_i$ with all earlier variables fixed. $v_i$ affects $L$ only through its children $j$ (nodes with $i\in\text{pa}(j)$). By the multivariable chain rule, $\dfrac{\partial L}{\partial v_i} = \sum_{j:\,i\in\text{pa}(j)}\dfrac{\partial L}{\partial v_j}\dfrac{\partial\phi_j}{\partial v_i}$.`,
      },
      {
        title: 'Induction in reverse order',
        body: t`Base case $\bar v_m = 1$. Every child $j$ of $i$ has $j>i$, so if all $\bar v_j$ with $j>i$ are already correct, the recursion gives $\bar v_i$ correctly. Processing $i = m-1,\dots,1$ therefore yields every partial derivative, in particular $\nabla_{v_1,\dots,v_n} L$.`,
      },
      {
        title: 'Cost',
        body: t`The backward sweep touches each edge $(i\to j)$ once, performing one multiply-add with the local partial $\partial\phi_j/\partial v_i$, which is available from values stored during the forward pass. Each elementary operation's local partials cost a constant multiple of the operation itself, so total cost is $\le c\cdot\operatorname{cost}(L)$, independent of the number of inputs $n$.`,
      },
      {
        title: 'Contrast with forward mode',
        body: t`Forward mode propagates $\partial v_j/\partial v_i$ for one input at a time, costing $O(n\cdot\operatorname{cost}(L))$ for the full gradient. With $n\approx10^{11}$ parameters and a scalar loss, reverse mode is the only feasible option.`,
      },
    ],
    remark: t`The price is memory: reverse mode must store (or recompute) forward activations. Activation checkpointing trades extra forward computation for memory, storing only $O(\sqrt{\text{layers}})$ checkpoints.`,
  },
  inAI: {
    summary: t`A single LLM training step is: forward pass over a batch of token sequences, cross-entropy loss, one backward pass producing gradients for every weight, then an optimiser update. Frameworks record the graph as operations execute, then sweep it in reverse. Engineering around the theorem's memory cost — checkpointing, mixed precision, sharding activations across GPUs — is a large part of large-scale training infrastructure.`,
    pipeline: [
      { stage: 'Forward', detail: t`Embeddings → $N$ transformer blocks → logits; activations needed later are saved or marked for recomputation.` },
      { stage: 'Loss', detail: t`Cross-entropy over all positions; its gradient w.r.t. logits is $\text{softmax}(z)-\text{onehot}(y)$.` },
      { stage: 'Backward', detail: t`Each block receives $\partial L/\partial(\text{output})$ and returns $\partial L/\partial(\text{input})$ plus weight gradients — the recursion above, block by block.` },
      { stage: 'All-reduce', detail: t`In data-parallel training, gradients from all GPUs are averaged.` },
      { stage: 'Update', detail: t`AdamW consumes the gradient; the cost of the whole step is roughly 3× a forward pass (≈ 6 FLOPs per parameter per token).` },
    ],
    code: {
      language: 'python',
      caption: 'Reverse-mode autodiff in 25 lines (scalar version)',
      source: t`
class Value:
    def __init__(self, data, parents=(), local_grads=()):
        self.data, self.grad = data, 0.0
        self._parents, self._local = parents, local_grads

    def __add__(self, o): return Value(self.data + o.data, (self, o), (1.0, 1.0))
    def __mul__(self, o): return Value(self.data * o.data, (self, o), (o.data, self.data))
    def tanh(self):
        import math; y = math.tanh(self.data)
        return Value(y, (self,), (1 - y * y,))

    def backward(self):
        order, seen = [], set()
        def topo(v):
            if v not in seen:
                seen.add(v); [topo(p) for p in v._parents]; order.append(v)
        topo(self)
        self.grad = 1.0
        for v in reversed(order):                       # reverse topological order
            for p, g in zip(v._parents, v._local):
                p.grad += v.grad * g                    # v̄_i += v̄_j · ∂v_j/∂v_i
`,
    },
  },
  viz: 'backprop',
  vizCaption: t`A two-neuron network as a computational graph. Blue numbers are forward values; red numbers are $\partial L/\partial(\cdot)$ flowing backward. Step the optimiser and compare the backprop derivative with a finite-difference check.`,
  videos: [
    { id: 'Ilg3gGewQ5U', title: 'Backpropagation, intuitively', channel: '3Blue1Brown' },
    { id: 'tIeHLnjs5U8', title: 'Backpropagation calculus', channel: '3Blue1Brown' },
  ],
  references: [
    { label: 'Rumelhart, Hinton & Williams (1986). Learning representations by back-propagating errors. Nature 323, 533–536.', url: 'https://doi.org/10.1038/323533a0', kind: 'paper' },
    { label: 'Baydin et al. (2018). Automatic Differentiation in Machine Learning: a Survey. JMLR.', url: 'https://arxiv.org/abs/1502.05767', kind: 'paper' },
    { label: 'Baur & Strassen (1983). The complexity of partial derivatives. Theoretical Computer Science 22.', url: 'https://doi.org/10.1016/0304-3975(83)90110-X', kind: 'paper' },
    { label: 'Chen et al. (2016). Training Deep Nets with Sublinear Memory Cost (activation checkpointing).', url: 'https://arxiv.org/abs/1604.06174', kind: 'paper' },
    { label: 'Griewank & Walther (2008). Evaluating Derivatives, 2nd ed. SIAM.', url: 'https://doi.org/10.1137/1.9780898717761', kind: 'book' },
  ],
  related: ['gradient-descent-convergence', 'universal-approximation-theorem', 'softmax-gibbs-variational-principle'],
};

export default entry;
