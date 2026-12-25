import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'bellman-banach-fixed-point',
  catalog: 'MR-014',
  title: 'Bellman Optimality via Banach’s Fixed-Point Theorem',
  aka: ['contraction mapping principle', 'value iteration convergence', 'principle of optimality'],
  status: 'proven',
  year: 1957,
  yearLabel: '1922 / 1957',
  authors: ['Stefan Banach', 'Richard Bellman'],
  domains: ['reinforcement-learning', 'games', 'optimization'],
  oneLiner: t`The Bellman operator shrinks distances by the discount factor $\gamma$, so it has exactly one fixed point — the optimal value function — and value iteration converges to it from anywhere, geometrically fast.`,
  statement: t`\begin{gathered}(\mathcal T V)(s) = \max_a\Big[r(s,a) + \gamma\sum_{s'}P(s'\mid s,a)V(s')\Big],\qquad \|\mathcal TV-\mathcal TW\|_\infty\le\gamma\|V-W\|_\infty \\ \Longrightarrow\quad \exists!\,V^\star=\mathcal TV^\star,\qquad \|V_k - V^\star\|_\infty\le\gamma^k\|V_0-V^\star\|_\infty\end{gathered}`,
  statementNote: t`Banach (1922): every contraction on a complete metric space has a unique fixed point, reached by iteration from any start. Acting greedily with respect to $V^\star$ is an optimal policy.`,
  intuition: t`The value of a state is the best immediate reward plus the discounted value of where you land — a self-referential definition. Bellman's operator turns any guess $V$ into a better-informed guess $\mathcal TV$ by looking one step ahead. Because future values are multiplied by $\gamma<1$, any error in the guess is shrunk by at least a factor $\gamma$ on every application, so repeated look-ahead must settle down to a single answer.

Practical reinforcement learning — Q-learning, DQN, temporal-difference value heads in AlphaZero and in RLHF critics — consists of approximate, sampled applications of this operator.`,
  history: {
    summary: t`Stefan Banach proved the contraction mapping principle in his 1920 doctoral thesis, published in *Fundamenta Mathematicae* in 1922; it became one of the most used tools in analysis, giving existence and uniqueness for differential and integral equations. Working at the RAND Corporation in the 1950s, Richard Bellman formulated dynamic programming and the principle of optimality, publishing *Dynamic Programming* in 1957 (he later wrote that he chose the name partly to sound unobjectionable to a Secretary of Defense hostile to “research”). Ronald Howard's policy iteration (1960), Chris Watkins's Q-learning (1989) and Gerald Tesauro's TD-Gammon (1992) carried the idea into learning; DeepMind's DQN (2015) and AlphaGo/AlphaZero (2016–2017) scaled it with neural networks.`,
    timeline: [
      { year: '1922', event: 'Banach’s fixed-point theorem published in *Fundamenta Mathematicae*.' },
      { year: '1957', event: 'Bellman’s *Dynamic Programming* and the Bellman equation.' },
      { year: '1960', event: 'Howard’s policy iteration for Markov decision processes.' },
      { year: '1989', event: 'Watkins introduces Q-learning (convergence proof with Dayan, 1992).' },
      { year: '1992', event: 'TD-Gammon reaches expert backgammon via temporal-difference learning.' },
      { year: '2015', event: 'DQN learns Atari games from pixels.' },
      { year: '2017', event: 'AlphaZero masters chess, shogi and Go by self-play with a learned value function.' },
    ],
  },
  uses: [
    { area: 'Game-playing AI', detail: t`Value networks in AlphaZero-style engines estimate $V^\star$ of board positions; search refines them.` },
    { area: 'Robotics & control', detail: t`Optimal control, the Hamilton–Jacobi–Bellman equation and model-predictive control share the same recursion.` },
    { area: 'Finance', detail: t`Optimal execution, American option exercise and dynamic portfolio choice are dynamic programmes.` },
    { area: 'Operations', detail: t`Inventory, routing and revenue-management problems are solved by value or policy iteration.` },
  ],
  proof: {
    approach: t`Show that $\mathcal T$ is a $\gamma$-contraction in the sup norm, then prove Banach's theorem.`,
    steps: [
      {
        title: 'Max is non-expansive',
        body: t`For any functions $f,g$ of $a$: $|\max_a f(a) - \max_a g(a)|\le\max_a|f(a)-g(a)|$. (If $\max f\ge\max g$, then $\max f - \max g = f(a^\star) - \max g\le f(a^\star)-g(a^\star)$ where $a^\star$ maximises $f$.)`,
      },
      {
        title: t`$\mathcal T$ is a $\gamma$-contraction`,
        body: t`For each $s$: $|(\mathcal TV)(s)-(\mathcal TW)(s)|\le\max_a\gamma\big|\sum_{s'}P(s'\mid s,a)(V(s')-W(s'))\big|\le\gamma\|V-W\|_\infty$, because the $P(\cdot\mid s,a)$ are probability weights. Take the sup over $s$.`,
      },
      {
        title: 'Iterates are Cauchy',
        body: t`Let $V_{k+1}=\mathcal TV_k$. Then $\|V_{k+1}-V_k\|\le\gamma^k\|V_1-V_0\|$ and, for $m>k$, $\|V_m-V_k\|\le\sum_{j=k}^{m-1}\gamma^j\|V_1-V_0\|\le\frac{\gamma^k}{1-\gamma}\|V_1-V_0\|\to0$.`,
      },
      {
        title: 'Existence and uniqueness',
        body: t`Bounded functions on the state space with the sup norm form a complete space, so $V_k\to V^\star$. Continuity of $\mathcal T$ (it is Lipschitz) gives $\mathcal TV^\star = \lim\mathcal TV_k = \lim V_{k+1} = V^\star$. If $\mathcal TW=W$ too, then $\|V^\star-W\| = \|\mathcal TV^\star-\mathcal TW\|\le\gamma\|V^\star-W\|$, forcing $W=V^\star$.`,
      },
      {
        title: 'Rate',
        body: t`$\|V_k-V^\star\| = \|\mathcal TV_{k-1}-\mathcal TV^\star\|\le\gamma\|V_{k-1}-V^\star\|\le\dots\le\gamma^k\|V_0-V^\star\|$. To reach accuracy $\epsilon$ needs about $\log(1/\epsilon)/\log(1/\gamma)$ iterations.`,
      },
    ],
    remark: t`The policy that is greedy with respect to $V^\star$ achieves $V^\star$ (it is a fixed point of the policy's own contraction $\mathcal T^\pi$ with the same value), hence is optimal. With function approximation the contraction can be lost — the “deadly triad” — which is why DQN needs target networks and replay buffers.`,
  },
  inAI: {
    summary: t`When a language model is fine-tuned with reinforcement learning (PPO-style RLHF, or RL from verifiable rewards on maths and code), generation is treated as a Markov decision process whose state is the prompt plus tokens so far and whose actions are tokens. A value head (critic) estimates expected future reward from each prefix using Bellman-style temporal-difference targets, and generalised advantage estimation combines these one-step look-aheads to tell the policy which tokens helped. Game engines in the AlphaZero family use the same idea with a value network trained on self-play outcomes.`,
    pipeline: [
      { stage: 'Roll out', detail: t`Sample a response token by token; record rewards (usually only at the end) and the critic's $V(s_t)$ at each prefix.` },
      { stage: 'TD errors', detail: t`$\delta_t = r_t + \gamma V(s_{t+1}) - V(s_t)$ — the Bellman residual at each step.` },
      { stage: 'Advantages (GAE)', detail: t`$\hat A_t = \sum_{l\ge0}(\gamma\lambda)^l\delta_{t+l}$ blends short and long look-aheads.` },
      { stage: 'Update critic', detail: t`Regress $V(s_t)$ toward $\hat A_t + V(s_t)$ — one approximate Bellman step.` },
      { stage: 'Update policy', detail: t`Increase log-probability of tokens with positive advantage (PPO clipped objective).` },
    ],
    code: {
      language: 'python',
      caption: 'Generalised advantage estimation from Bellman residuals',
      source: t`
def gae(rewards, values, gamma=1.0, lam=0.95):
    """rewards[t], values[t] for t = 0..T-1; values has an extra bootstrap entry values[T]."""
    adv, last = [0.0] * len(rewards), 0.0
    for t in reversed(range(len(rewards))):
        delta = rewards[t] + gamma * values[t + 1] - values[t]   # Bellman (TD) residual
        last = delta + gamma * lam * last
        adv[t] = last
    returns = [a + v for a, v in zip(adv, values[:-1])]          # critic regression targets
    return adv, returns
`,
    },
  },
  viz: 'bellman',
  vizCaption: t`Value iteration on a $5\times5$ gridworld with a goal, a pit and slippery moves. Colours are $V_k$, arrows the greedy policy. The right panel shows the update size shrinking at least as fast as $\gamma^k$ — Banach's contraction, measured.`,
  videos: [
    { id: '_j6pvGEchWU', title: 'Bellman Equations, Dynamic Programming, Generalized Policy Iteration' },
    { id: '0iqhEm7Ge50', title: 'Reinforcement Learning: The Bellman Equation' },
  ],
  references: [
    { label: 'Banach, S. (1922). Sur les opérations dans les ensembles abstraits et leur application aux équations intégrales. Fund. Math. 3.', url: 'https://eudml.org/doc/213289', kind: 'paper' },
    { label: 'Sutton & Barto (2018). Reinforcement Learning: An Introduction, 2nd ed. (free online).', url: 'http://incompleteideas.net/book/the-book-2nd.html', kind: 'book' },
    { label: 'Mnih et al. (2015). Human-level control through deep reinforcement learning. Nature 518.', url: 'https://doi.org/10.1038/nature14236', kind: 'paper' },
    { label: 'Schulman et al. (2015). High-Dimensional Continuous Control Using Generalized Advantage Estimation.', url: 'https://arxiv.org/abs/1506.02438', kind: 'paper' },
    { label: 'Silver et al. (2017). Mastering Chess and Shogi by Self-Play with a General Reinforcement Learning Algorithm.', url: 'https://arxiv.org/abs/1712.01815', kind: 'paper' },
  ],
  related: ['markov-chain-convergence', 'zermelo-theorem', 'ucb-bandit-regret'],
};

export default entry;
