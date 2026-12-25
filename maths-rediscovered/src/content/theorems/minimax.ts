import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'von-neumann-minimax',
  catalog: 'MR-016',
  title: "Von Neumann's Minimax Theorem",
  aka: ['fundamental theorem of zero-sum games', 'saddle-point theorem'],
  status: 'proven',
  year: 1928,
  authors: ['John von Neumann'],
  domains: ['games', 'optimization', 'llm-training'],
  oneLiner: t`In any finite two-player zero-sum game, once players may randomise, the best guaranteed payoff for one side equals the least the other side can hold them to — so the game has a well-defined value and optimal strategies.`,
  statement: t`A\in\mathbb R^{m\times n}:\qquad \max_{x\in\Delta_m}\ \min_{y\in\Delta_n}\ x^\top A\,y \;=\; \min_{y\in\Delta_n}\ \max_{x\in\Delta_m}\ x^\top A\,y`,
  statementNote: t`$\Delta_m$ is the set of mixed strategies (probability vectors). With pure strategies only, $\max\min\le\min\max$ can be strict (matching pennies); mixing closes the gap.`,
  intuition: t`If you must announce your strategy first, you should expect the worst; if your opponent must announce first, you can exploit them. Normally moving second is an advantage. Von Neumann's theorem says that when both sides can randomise, the advantage vanishes: there is a mixed strategy for you that guarantees value $v$ even if the opponent knows it, and one for the opponent that holds you to $v$ even if you know it.

This is why penalty takers mix their shots and why poker players must bluff at the right frequency: any predictable pattern hands value to the other side.`,
  history: {
    summary: t`Émile Borel studied mixed strategies in the early 1920s but doubted a general minimax result held. John von Neumann proved it for all finite zero-sum games in “Zur Theorie der Gesellschaftsspiele” (*Mathematische Annalen*, 1928), using a fixed-point-style topological argument; he later called it the founding result of game theory. Jean Ville gave an elementary convexity proof in 1938, von Neumann and Morgenstern's *Theory of Games and Economic Behavior* (1944) built economics on it, and in 1947 von Neumann recognised that it is equivalent to linear-programming duality, which George Dantzig was developing. John Nash's 1950 equilibrium theorem extended the idea to non-zero-sum games, and Maurice Sion (1958) generalised the minimax equality to convex–concave functions. In 1999 Freund and Schapire gave the learning-theoretic proof used below.`,
    timeline: [
      { year: '1921', event: 'Borel introduces mixed strategies.' },
      { year: '1928', event: 'Von Neumann proves the minimax theorem.' },
      { year: '1944', event: 'Von Neumann & Morgenstern, *Theory of Games and Economic Behavior*.' },
      { year: '1947', event: 'Equivalence with linear-programming duality recognised.' },
      { year: '1950', event: 'Nash proves existence of equilibria in general games.' },
      { year: '1958', event: 'Sion’s minimax theorem for quasi-convex/concave functions.' },
      { year: '2014', event: 'Generative adversarial networks are trained as a minimax game.' },
      { year: '2017–19', event: 'Libratus and Pluribus beat top poker professionals with equilibrium-finding algorithms.' },
    ],
  },
  uses: [
    { area: 'Poker & imperfect-information games', detail: t`Counterfactual regret minimisation converges to minimax strategies; it powered Libratus and Pluribus.` },
    { area: 'Robust optimisation', detail: t`Worst-case design (“minimise the maximum loss over an uncertainty set”) is solved through minimax duality.` },
    { area: 'Adversarial training', detail: t`Robust models solve $\min_\theta\max_{\|\delta\|\le\epsilon}\text{loss}(x+\delta)$.` },
    { area: 'Boosting', detail: t`AdaBoost can be read as playing a zero-sum game between examples and weak learners; the minimax value is the achievable margin.` },
    { area: 'Security games', detail: t`Randomised patrol schedules for airports and coast guards are computed as minimax/Stackelberg strategies.` },
  ],
  proof: {
    approach: t`Weak duality is immediate. For strong duality we use no-regret learning: if the row player runs multiplicative weights against a best-responding opponent, the average play certifies both sides of the equality up to an error that vanishes.`,
    steps: [
      {
        title: 'Weak duality',
        body: t`For any $x,y$: $\min_{y'}x^\top Ay'\le x^\top Ay\le\max_{x'}x'^\top Ay$. Maximising the left side over $x$ and minimising the right over $y$ gives $\max_x\min_y\le\min_y\max_x$.`,
      },
      {
        title: 'Play a repeated game',
        body: t`Rescale so $A\in[0,1]^{m\times n}$. For $t=1..T$: the row player picks $x_t$ by multiplicative weights (Hedge) on past payoffs; the column player best-responds, $y_t\in\arg\min_y x_t^\top Ay$ (a pure strategy).`,
      },
      {
        title: 'Regret bound',
        body: t`Hedge guarantees, for every fixed $x$: $\frac1T\sum_t x^\top Ay_t - \frac1T\sum_t x_t^\top Ay_t\le\sqrt{\frac{\ln m}{2T}} =: \epsilon_T$. (Standard potential argument on $\sum_i w_i$.)`,
      },
      {
        title: 'Chain the inequalities',
        body: t`Let $\bar x = \frac1T\sum x_t$, $\bar y = \frac1T\sum y_t$. Then $\min_y\max_x x^\top Ay\le\max_x x^\top A\bar y = \max_x\frac1T\sum_t x^\top Ay_t\le\frac1T\sum_t x_t^\top Ay_t+\epsilon_T = \frac1T\sum_t\min_y x_t^\top Ay+\epsilon_T\le\min_y\bar x^\top Ay+\epsilon_T\le\max_x\min_y x^\top Ay+\epsilon_T$. (The penultimate step: a minimum of a sum is at least the sum of minima.)`,
      },
      {
        title: t`Let $T\to\infty$`,
        body: t`$\epsilon_T\to0$, so $\min_y\max_x\le\max_x\min_y$. Together with weak duality, equality holds; $\bar x$ and $\bar y$ are $\epsilon_T$-optimal strategies.`,
      },
    ],
    remark: t`This proof is also an algorithm: self-play with no-regret learners converges (in average) to minimax strategies. That is exactly how modern poker AIs and many multi-agent training schemes compute equilibria.`,
  },
  inAI: {
    summary: t`Several AI training methods are explicitly two-player zero-sum games. GANs pit a generator against a discriminator; adversarial training pits a model against a worst-case perturbation; automated red-teaming pits an attacker model that searches for harmful prompts against a defender being trained to refuse them. Minimax theory tells us what solution these games are aiming for and why naive simultaneous gradient steps can cycle rather than converge — motivating averaged iterates, optimistic gradients and no-regret updates.`,
    pipeline: [
      { stage: 'Define the game', detail: t`Payoff = defender's loss on attacker-generated inputs (e.g. harmfulness score of the defender's response).` },
      { stage: 'Attacker step', detail: t`Update the attacker to increase the payoff — a best-response (or no-regret) move.` },
      { stage: 'Defender step', detail: t`Fine-tune the defender on the attacks found, minimising the payoff while a KL term preserves helpfulness.` },
      { stage: 'Average & evaluate', detail: t`Keep a population or running average of past attackers; evaluate against all of them to avoid cycling.` },
    ],
    code: {
      language: 'python',
      caption: 'Solving a zero-sum matrix game by multiplicative-weights self-play',
      source: t`
import numpy as np

def solve_zero_sum(A, T=20_000, eta=None):
    """A: payoff to the row (max) player, entries in [0, 1]. Returns average strategies and value."""
    m, n = A.shape
    eta = eta or np.sqrt(8 * np.log(m) / T)
    w, xs, ys = np.ones(m), np.zeros(m), np.zeros(n)
    for _ in range(T):
        x = w / w.sum()
        j = np.argmin(x @ A)              # column best response
        w *= np.exp(eta * A[:, j])        # Hedge update for the row player
        xs += x; ys[j] += 1
    x_bar, y_bar = xs / T, ys / T
    return x_bar, y_bar, float(x_bar @ A @ y_bar)
`,
    },
  },
  viz: 'minimax',
  vizCaption: t`The row player's expected payoff as a function of their mixing probability, one line per opponent pure strategy. The opponent will always pick the lower line, so the row player maximises the red lower envelope; its peak equals the opponent's minimax value.`,
  videos: [
    { id: 'toP9XPT7Bv4', title: 'The Minimax Theorem' },
    { id: 'v-chgwlwqTk', title: 'A Second Course in Algorithms, Lecture 10: The Minimax Theorem & Algorithms for Linear Programming', channel: 'Tim Roughgarden' },
  ],
  references: [
    { label: 'von Neumann, J. (1928). Zur Theorie der Gesellschaftsspiele. Mathematische Annalen 100.', url: 'https://doi.org/10.1007/BF01448847', kind: 'paper' },
    { label: 'Freund & Schapire (1999). Adaptive game playing using multiplicative weights. Games and Economic Behavior 29.', url: 'https://doi.org/10.1006/game.1999.0738', kind: 'paper' },
    { label: 'Goodfellow et al. (2014). Generative Adversarial Networks.', url: 'https://arxiv.org/abs/1406.2661', kind: 'paper' },
    { label: 'Madry et al. (2017). Towards Deep Learning Models Resistant to Adversarial Attacks.', url: 'https://arxiv.org/abs/1706.06083', kind: 'paper' },
    { label: 'Brown & Sandholm (2019). Superhuman AI for multiplayer poker. Science 365.', url: 'https://doi.org/10.1126/science.aay2400', kind: 'paper' },
  ],
  related: ['zermelo-theorem', 'ucb-bandit-regret', 'kl-divergence-gibbs-inequality'],
};

export default entry;
