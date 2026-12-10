import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'zermelo-theorem',
  catalog: 'MR-017',
  title: "Zermelo's Theorem (Determinacy of Chess)",
  aka: ['backward induction theorem', 'determinacy of finite games of perfect information'],
  status: 'proven',
  year: 1913,
  authors: ['Ernst Zermelo', 'Dénes Kőnig', 'László Kalmár'],
  domains: ['games', 'complexity', 'reinforcement-learning'],
  oneLiner: t`In chess — or any finite two-player game with perfect information and no chance — either White can force a win, Black can force a win, or both can force at least a draw. The game has a definite value; we just cannot compute it.`,
  statement: t`\begin{gathered}\text{Finite game } G \text{ of perfect information} \;\Longrightarrow\; v(G)\in\{+1,0,-1\}\ \text{exists, where} \\ v(s)=\begin{cases}\text{outcome}(s) & s\ \text{terminal}\\ \max_{s'\in\text{succ}(s)}v(s') & \text{White to move}\\ \min_{s'\in\text{succ}(s)}v(s') & \text{Black to move}\end{cases}\end{gathered}`,
  statementNote: t`Each player has a pure strategy that achieves $v$ against every opponent strategy. Tic-tac-toe has $v=0$; chess's value is unknown.`,
  intuition: t`Work backwards from the end. In every final position the result is known. One move earlier, the player to move simply picks the child with the best known result for them — so that position's value is now known too. Keep going and every position, including the start, receives a value, along with a strategy for each side that guarantees it.

The catch is scale. Shannon estimated chess has around $10^{120}$ possible games; the tree cannot be enumerated. Real engines search a few dozen moves deep with alpha–beta pruning and then substitute an evaluation function — classically hand-tuned, now a neural network — for the true value.`,
  history: {
    summary: t`Ernst Zermelo, better known for axiomatic set theory, presented “Über eine Anwendung der Mengenlehre auf die Theorie des Schachspiels” at the 1912 International Congress of Mathematicians (published 1913). He showed that if White can force a win, it can do so within a bounded number of moves. Dénes Kőnig (1927) and László Kalmár (1928) repaired gaps and generalised the argument; the modern backward-induction formulation is often attributed to Zermelo though his original proof was different. Claude Shannon's 1950 paper “Programming a Computer for Playing Chess” turned the idea into the minimax search architecture of every chess engine since. Some games have been solved outright: Connect Four (1988), checkers (2007), and all chess endgames with up to seven pieces (2012).`,
    timeline: [
      { year: '1913', event: 'Zermelo’s theorem on chess.' },
      { year: '1927–28', event: 'Kőnig and Kalmár refine and generalise the proof.' },
      { year: '1950', event: 'Shannon: minimax search with evaluation functions; ~$10^{120}$ game-tree estimate.' },
      { year: '1975', event: 'Knuth & Moore analyse alpha–beta pruning.' },
      { year: '1997', event: 'Deep Blue defeats Garry Kasparov.' },
      { year: '2007', event: 'Checkers weakly solved: perfect play is a draw.' },
      { year: '2012', event: 'Lomonosov 7-piece chess endgame tablebases completed.' },
      { year: '2017', event: 'AlphaZero learns chess from self-play alone.' },
      { year: '2024', event: 'A transformer trained on engine evaluations plays at grandmaster level without explicit search.' },
    ],
  },
  uses: [
    { area: 'Chess & game engines', detail: t`Minimax with alpha–beta, transposition tables and neural evaluation (Stockfish NNUE, Leela) approximate Zermelo's value.` },
    { area: 'Endgame tablebases', detail: t`Retrograde analysis — literally backward induction — gives perfect play for all positions with few pieces.` },
    { area: 'Program verification', detail: t`Model checking of reactive systems solves two-player games between a controller and its environment.` },
    { area: 'Economics', detail: t`Backward induction gives subgame-perfect equilibria in sequential bargaining and entry-deterrence models.` },
  ],
  proof: {
    approach: t`Induction on the depth of the (finite) game tree.`,
    steps: [
      {
        title: 'Setup',
        body: t`A finite game of perfect information is a finite rooted tree; each internal node is labelled with the player to move, and each leaf with an outcome in $\{+1,0,-1\}$ (White wins / draw / Black wins). Chess is finite because the (automatic) seventy-five-move and fivefold-repetition rules end every game.`,
      },
      {
        title: 'Base case',
        body: t`A tree of depth 0 is a single leaf; its outcome is its value, and the empty strategy achieves it.`,
      },
      {
        title: 'Inductive step',
        body: t`Suppose every game of depth $<d$ has a value with optimal strategies. A game of depth $d$ with White to move has subgames $G_1,\dots,G_k$ of depth $<d$ with values $v_1,\dots,v_k$. Let White move to the child with $v_j = \max_i v_i$ and then follow the optimal strategy there: this guarantees at least $\max_i v_i$. Conversely, whatever White moves to, Black's optimal strategy in that subgame holds White to at most $v_i\le\max_i v_i$. So the value is $\max_i v_i$. The Black-to-move case is symmetric with $\min$.`,
      },
      {
        title: 'Trichotomy',
        body: t`The value at the root is $+1$ (White forces a win), $-1$ (Black forces a win) or $0$ (each side can force at least a draw), and exactly one holds.`,
      },
    ],
    remark: t`Alpha–beta pruning computes the same root value while skipping branches that cannot affect it; with perfect move ordering it examines about $b^{d/2}$ instead of $b^d$ nodes, doubling the reachable depth.`,
  },
  inAI: {
    summary: t`Modern game AIs learn an approximation of Zermelo's value function. AlphaZero's value network is trained to predict self-play outcomes and is used in place of the unreachable true value at the leaves of a search tree. Research in 2024 showed a 270M-parameter transformer trained to imitate Stockfish's evaluations of millions of positions reaches grandmaster-level blitz play with no search at all — the theorem's value function compressed into a network. LLM reasoning systems that search over steps and score partial solutions with a learned verifier follow the same template.`,
    pipeline: [
      { stage: 'Generate positions', detail: t`Self-play (AlphaZero) or a large database of positions (supervised).` },
      { stage: 'Label values', detail: t`Game outcomes, tablebase results, or a strong engine's evaluation — estimates of $v(s)$.` },
      { stage: 'Train the network', detail: t`Predict value (and a move policy) from the board encoding.` },
      { stage: 'Search', detail: t`Use minimax/alpha–beta or MCTS, calling the network at the frontier instead of searching to the end.` },
      { stage: 'Play', detail: t`Pick the move whose subtree has the best backed-up value.` },
    ],
    code: {
      language: 'python',
      caption: 'Negamax with alpha–beta pruning and a learned evaluator at the horizon',
      source: t`
def negamax(pos, depth, alpha, beta, evaluate):
    """Value from the side-to-move's perspective; evaluate() approximates Zermelo's v(s)."""
    if depth == 0 or pos.is_terminal():
        return evaluate(pos)
    best = -float("inf")
    for move in pos.ordered_moves():          # good ordering ⇒ more cut-offs
        score = -negamax(pos.play(move), depth - 1, -beta, -alpha, evaluate)
        best = max(best, score)
        alpha = max(alpha, score)
        if alpha >= beta:                     # opponent will never allow this line
            break
    return best
`,
    },
  },
  viz: 'zermelo',
  vizCaption: t`Tic-tac-toe solved by backward induction in your browser. Each empty square shows the result of playing there under perfect play. The engine never loses; the counters show how much work alpha–beta pruning saves over plain minimax for the current position.`,
  videos: [
    { id: 'l-hh51ncgDI', title: 'Algorithms Explained — minimax and alpha-beta pruning', channel: 'Sebastian Lague' },
  ],
  references: [
    { label: 'Schwalbe & Walker (2001). Zermelo and the Early History of Game Theory. Games and Economic Behavior 34 (includes an English translation of Zermelo 1913).', url: 'https://doi.org/10.1006/game.2000.0794', kind: 'paper' },
    { label: 'Shannon, C. E. (1950). Programming a Computer for Playing Chess. Philosophical Magazine 41.', url: 'https://doi.org/10.1080/14786445008521796', kind: 'paper' },
    { label: 'Schaeffer et al. (2007). Checkers Is Solved. Science 317.', url: 'https://doi.org/10.1126/science.1144079', kind: 'paper' },
    { label: 'Silver et al. (2017). Mastering Chess and Shogi by Self-Play with a General Reinforcement Learning Algorithm.', url: 'https://arxiv.org/abs/1712.01815', kind: 'paper' },
    { label: 'Ruoss et al. (2024). Grandmaster-Level Chess Without Search.', url: 'https://arxiv.org/abs/2402.04494', kind: 'paper' },
  ],
  related: ['von-neumann-minimax', 'bellman-banach-fixed-point', 'p-versus-np'],
};

export default entry;
