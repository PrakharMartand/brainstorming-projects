import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'ucb-bandit-regret',
  catalog: 'MR-015',
  title: 'Logarithmic Regret of UCB (and the Lai–Robbins Bound)',
  aka: ['optimism in the face of uncertainty', 'UCB1 regret theorem', 'multi-armed bandit lower bound'],
  status: 'proven',
  year: 2002,
  yearLabel: '1985 / 2002',
  authors: ['Tze Leung Lai', 'Herbert Robbins', 'Peter Auer', 'Nicolò Cesa-Bianchi', 'Paul Fischer'],
  domains: ['reinforcement-learning', 'games', 'probability'],
  oneLiner: t`Pick the option with the highest optimistic estimate, mean + $\sqrt{2\ln t/n}$, and your total regret grows only logarithmically in time — which is the best any strategy can do.`,
  statement: t`\mathbb E[R_T] \;\le\; \sum_{i:\Delta_i>0}\frac{8\ln T}{\Delta_i} + \Big(1+\frac{\pi^2}{3}\Big)\sum_{i}\Delta_i,\qquad \liminf_{T\to\infty}\frac{\mathbb E[N_i(T)]}{\ln T}\;\ge\;\frac{1}{D_{\mathrm{KL}}(\nu_i\,\|\,\nu^\star)}`,
  statementNote: t`Left: UCB1 with rewards in $[0,1]$, gaps $\Delta_i = \mu^\star-\mu_i$ (Auer, Cesa-Bianchi & Fischer 2002). Right: any consistent strategy must try each suboptimal arm $i$ at least this often (Lai & Robbins 1985), so $\Theta(\ln T)$ regret is optimal.`,
  intuition: t`You face several slot machines with unknown payouts. Exploit the best-looking one and you may never discover a better machine you were unlucky with early; explore uniformly and you waste pulls on machines you already know are bad.

UCB resolves this with optimism: score each arm by the most favourable mean still plausible given the data — its average plus a confidence radius that shrinks as it is pulled more and grows slowly with time. A bad arm gets tried only until its optimistic score falls below the best arm's realistic one, which takes about $\ln T/\Delta^2$ pulls. Nothing smarter is possible: Lai and Robbins showed every good strategy must pay that much to tell the arms apart.`,
  history: {
    summary: t`William Thompson posed the problem of allocating patients between two treatments in 1933 and proposed what is now Thompson sampling. Herbert Robbins formalised the multi-armed bandit in 1952. In 1985 Tze Leung Lai and Robbins proved the asymptotic lower bound and constructed index policies achieving it; Rajeev Agrawal (1995) simplified them into sample-mean-based upper confidence bounds. Peter Auer, Nicolò Cesa-Bianchi and Paul Fischer's 2002 finite-time analysis of UCB1 made the method a textbook staple. In 2006 Levente Kocsis and Csaba Szepesvári applied UCB at every node of a game tree (UCT), creating Monte Carlo tree search as used in computer Go; AlphaGo's PUCT rule is a descendant.`,
    timeline: [
      { year: '1933', event: 'Thompson’s two-treatment allocation problem.' },
      { year: '1952', event: 'Robbins formulates sequential design of experiments as a bandit problem.' },
      { year: '1985', event: 'Lai & Robbins: asymptotic lower bound and optimal index policies.' },
      { year: '1995', event: 'Agrawal’s sample-mean UCB policies.' },
      { year: '2002', event: 'Auer, Cesa-Bianchi & Fischer: finite-time regret of UCB1.' },
      { year: '2006', event: 'Kocsis & Szepesvári: UCT, the bandit-based Monte Carlo tree search.' },
      { year: '2016', event: 'AlphaGo combines PUCT tree search with deep networks and defeats Lee Sedol.' },
    ],
  },
  uses: [
    { area: 'Tree search in games', detail: t`MCTS chooses which move to explore by a UCB-style rule at each node; AlphaZero adds a learned prior.` },
    { area: 'Online experiments', detail: t`Adaptive A/B testing and ad/creative selection shift traffic toward winners while still exploring.` },
    { area: 'Recommenders', detail: t`Contextual bandits (LinUCB) decide which article or product to show when feedback is only on the shown item.` },
    { area: 'Hyper-parameter search', detail: t`Successive halving and Hyperband treat configurations as arms and allocate training budget by results.` },
    { area: 'Model routing', detail: t`Routers that pick which LLM or prompt to use per query can learn online with bandit algorithms.` },
  ],
  proof: {
    approach: t`Bound how often a suboptimal arm $i$ is pulled: after $\ell = \lceil 8\ln T/\Delta_i^2\rceil$ pulls, choosing it requires a rare Hoeffding failure.`,
    steps: [
      {
        title: 'Regret decomposition',
        body: t`$\mathbb E[R_T] = \sum_i\Delta_i\,\mathbb E[N_i(T)]$, where $N_i(T)$ counts pulls of arm $i$. So it suffices to show $\mathbb E[N_i(T)]\le 8\ln T/\Delta_i^2 + 1 + \pi^2/3$.`,
      },
      {
        title: 'When can a bad arm win?',
        body: t`Write $c_{t,s}=\sqrt{2\ln t/s}$. If arm $i$ is chosen at time $t$ while it has $s_i\ge\ell$ pulls, then $\bar X_{i,s_i}+c_{t,s_i}\ge\bar X^\star_{s^\star}+c_{t,s^\star}$, which forces at least one of: (a) $\bar X^\star_{s^\star}\le\mu^\star-c_{t,s^\star}$, (b) $\bar X_{i,s_i}\ge\mu_i+c_{t,s_i}$, or (c) $\mu^\star<\mu_i+2c_{t,s_i}$.`,
      },
      {
        title: 'Rule out (c)',
        body: t`(c) says $\Delta_i<2\sqrt{2\ln t/s_i}$, i.e. $s_i<8\ln t/\Delta_i^2\le\ell$. So once arm $i$ has $\ell$ pulls, (c) cannot happen.`,
      },
      {
        title: 'Hoeffding for (a) and (b)',
        body: t`By Hoeffding, $\Pr(\text{a})\le e^{-2s^\star c_{t,s^\star}^2} = t^{-4}$ and likewise $\Pr(\text{b})\le t^{-4}$ for each fixed pair $(s^\star,s_i)$. Summing over all $s^\star,s_i<t$ and all $t$: $\sum_t\sum_{s^\star}\sum_{s_i}2t^{-4}\le\sum_t 2t^{-2} = \pi^2/3$.`,
      },
      {
        title: 'Conclude',
        body: t`$\mathbb E[N_i(T)]\le\ell+\pi^2/3\le 8\ln T/\Delta_i^2+1+\pi^2/3$. Multiplying by $\Delta_i$ and summing gives the theorem.`,
      },
    ],
    remark: t`The Lai–Robbins lower bound is proved by a change-of-measure argument: if an algorithm pulled arm $i$ only $o(\ln T)$ times, it could not distinguish the true world from one where arm $i$ is secretly best, and would suffer linear regret there.`,
  },
  inAI: {
    summary: t`The clearest AI deployment is Monte Carlo tree search. AlphaZero, MuZero and many game and planning agents decide which branch to expand using PUCT, $a = \arg\max\big[Q(s,a) + c\,P(s,a)\frac{\sqrt{N(s)}}{1+N(s,a)}\big]$ — the UCB idea with the confidence bonus scaled by a neural network's prior. The same explore/exploit logic is used when LLM systems search over candidate reasoning steps, route queries between models, or adaptively allocate evaluation and red-teaming budget.`,
    pipeline: [
      { stage: 'Select', detail: t`From the root, repeatedly pick the child maximising value estimate + exploration bonus.` },
      { stage: 'Expand', detail: t`At a leaf, query the policy network for move priors $P(s,\cdot)$.` },
      { stage: 'Evaluate', detail: t`Use the value network (or a rollout) to estimate the leaf's outcome.` },
      { stage: 'Back up', detail: t`Update visit counts $N$ and mean values $Q$ along the path.` },
      { stage: 'Act', detail: t`After a budget of simulations, play the most-visited move; visit counts also become the policy's training target.` },
    ],
    code: {
      language: 'python',
      caption: 'UCB1 and the PUCT selection rule',
      source: t`
import math

def ucb1(means, counts, t):
    return max(range(len(means)), key=lambda i: means[i] + math.sqrt(2 * math.log(t) / counts[i]))

def puct(Q, N, P, c=1.5):
    """Q, N, P: per-child value, visit count, prior. AlphaZero-style selection."""
    total = sum(N)
    return max(range(len(Q)), key=lambda a: Q[a] + c * P[a] * math.sqrt(total) / (1 + N[a]))
`,
    },
  },
  viz: 'ucb',
  vizCaption: t`Five Bernoulli arms, 3,000 rounds, averaged over 24 runs. Greedy and ε-greedy suffer linear regret; UCB1's grows like $\ln t$, tracking the shape of the Lai–Robbins bound (green, dashed). The right panel shows UCB concentrating its pulls on the best arm.`,
  videos: [
    { id: 'FgmMK6RPU1c', title: 'Best Multi-Armed Bandit Strategy? (feat: UCB Method)' },
    { id: 'u1UcjxAZrFI', title: 'UCB Algorithms and Regret Bound in Multi-Armed Bandit Problems (lecture)' },
  ],
  references: [
    { label: 'Lai, T. L. & Robbins, H. (1985). Asymptotically efficient adaptive allocation rules. Adv. Appl. Math. 6(1).', url: 'https://doi.org/10.1016/0196-8858(85)90002-8', kind: 'paper' },
    { label: 'Auer, Cesa-Bianchi & Fischer (2002). Finite-time Analysis of the Multiarmed Bandit Problem. Machine Learning 47.', url: 'https://doi.org/10.1023/A:1013689704352', kind: 'paper' },
    { label: 'Kocsis & Szepesvári (2006). Bandit Based Monte-Carlo Planning. ECML.', url: 'https://doi.org/10.1007/11871842_29', kind: 'paper' },
    { label: 'Silver et al. (2017). Mastering the game of Go without human knowledge. Nature 550.', url: 'https://doi.org/10.1038/nature24270', kind: 'paper' },
    { label: 'Lattimore & Szepesvári (2020). Bandit Algorithms. Cambridge University Press (free PDF).', url: 'https://tor-lattimore.com/downloads/book/book.pdf', kind: 'book' },
  ],
  related: ['hoeffding-inequality', 'bellman-banach-fixed-point', 'zermelo-theorem'],
};

export default entry;
