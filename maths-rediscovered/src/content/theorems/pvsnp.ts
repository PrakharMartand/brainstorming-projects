import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'p-versus-np',
  catalog: 'MR-020',
  title: 'P versus NP (and the Cook–Levin Theorem)',
  aka: ['Millennium Prize Problem', 'is verifying as hard as finding?'],
  status: 'open',
  year: 1971,
  authors: ['Stephen Cook', 'Leonid Levin', 'Richard Karp'],
  domains: ['complexity', 'games', 'llm-inference'],
  oneLiner: t`If a proposed solution can be checked quickly, can it also be found quickly? Nobody knows — but Cook and Levin proved that answering it for Boolean satisfiability answers it for thousands of problems at once.`,
  statement: t`\mathsf P \overset{?}{=} \mathsf{NP},\qquad \text{where}\quad \textsf{SAT}\in\mathsf P \iff \mathsf P = \mathsf{NP}\quad(\text{Cook–Levin: SAT is }\mathsf{NP}\text{-complete})`,
  statementNote: t`$\mathsf P$: decision problems solvable in time polynomial in the input size. $\mathsf{NP}$: problems whose “yes” answers have certificates checkable in polynomial time. The Cook–Levin part is a proven theorem; whether $\mathsf P=\mathsf{NP}$ is open, with a one-million-dollar Clay Millennium Prize.`,
  intuition: t`Solving a Sudoku can take a long search; checking a filled-in grid takes seconds. $\mathsf{NP}$ is the class of problems with that “easy to check” property; $\mathsf P$ is the class that is also easy to solve. Almost everyone believes they differ — that some puzzles are genuinely harder to solve than to check — but no proof exists.

The Cook–Levin theorem makes the question concrete: any problem in $\mathsf{NP}$ can be translated, efficiently, into a Boolean formula that is satisfiable exactly when the original answer is “yes”. So a fast algorithm for satisfiability would give fast algorithms for scheduling, protein folding models, circuit design, and breaking most of today's public-key cryptography.`,
  history: {
    summary: t`In a 1956 letter to John von Neumann, Kurt Gödel asked whether finding proofs of length $n$ could be done in time linear or quadratic in $n$ — essentially the P vs NP question. Stephen Cook formalised NP-completeness and proved SAT complete in “The Complexity of Theorem-Proving Procedures” (STOC 1971); Leonid Levin found the same result independently in the Soviet Union (published 1973). Richard Karp showed 21 classic combinatorial problems NP-complete in 1972, revealing how widespread the phenomenon is. The Clay Mathematics Institute listed P vs NP among its seven Millennium Prize Problems in 2000. Three barriers — relativisation (1975), natural proofs (1994) and algebrisation (2008) — explain why standard techniques cannot settle it.

The algebraic analogue posed by Leslie Valiant in 1979, VP vs VNP, concerns the permanent versus the determinant. As reported by Quanta Magazine in December 2026, Anthropic and OpenAI each announced Lean-verified proofs that VP ≠ VNP within hours of each other; complexity theorists are still assessing implications, and the result does not settle P vs NP.`,
    timeline: [
      { year: '1956', event: 'Gödel’s letter to von Neumann anticipates the question.' },
      { year: '1971', event: 'Cook proves SAT is NP-complete.' },
      { year: '1972', event: 'Karp’s 21 NP-complete problems.' },
      { year: '1973', event: 'Levin independently publishes universal search problems.' },
      { year: '1975', event: 'Baker–Gill–Solovay: relativising techniques cannot resolve P vs NP.' },
      { year: '1979', event: 'Valiant poses the algebraic analogue, VP vs VNP.' },
      { year: '1994', event: 'Razborov–Rudich “natural proofs” barrier.' },
      { year: '2000', event: 'Named a Clay Millennium Prize Problem.' },
      { year: '2026', event: 'Lean-verified AI-assisted proofs that VP ≠ VNP are announced (P vs NP remains open).' },
    ],
  },
  uses: [
    { area: 'Cryptography', detail: t`Public-key encryption and digital signatures rely on problems believed hard to solve but easy to verify; $\mathsf P=\mathsf{NP}$ (constructively, efficiently) would break them.` },
    { area: 'SAT/SMT solvers', detail: t`Despite worst-case hardness, modern solvers handle industrial instances with millions of variables in chip verification, software analysis and scheduling.` },
    { area: 'Operations research', detail: t`NP-hardness tells engineers to reach for approximation algorithms, heuristics or integer-programming solvers rather than exact polynomial algorithms.` },
    { area: 'Proof assistants', detail: t`Checking a formal proof (in Lean, Coq) is efficient; finding one is the hard search — the asymmetry at the core of NP.` },
  ],
  proof: {
    approach: t`P vs NP itself is unproven. What follows is the proof of the Cook–Levin theorem, which gives the question its force: SAT is in NP, and every NP problem reduces to SAT in polynomial time.`,
    steps: [
      {
        title: 'SAT is in NP',
        body: t`A certificate is a truth assignment; evaluating a formula of size $s$ under it takes $O(s)$ time.`,
      },
      {
        title: 'Encode a verifier run as a tableau',
        body: t`Let $L\in\mathsf{NP}$ with a verifier $V(x,c)$ — a Turing machine running in time $p(n)$. Its computation on input $(x,c)$ is a $p(n)\times p(n)$ grid: row $i$ is the tape contents, head position and state at step $i$.`,
      },
      {
        title: 'Boolean variables for cells',
        body: t`Introduce a variable $X_{i,j,\sigma}$ meaning “cell $(i,j)$ holds symbol $\sigma$” (states folded into symbols). There are $O(p(n)^2)$ of them, plus free variables for the bits of the certificate $c$.`,
      },
      {
        title: 'Local constraints',
        body: t`Write clauses saying: each cell holds exactly one symbol; row 0 encodes $x$ followed by the certificate bits; every $2\times3$ window is consistent with the machine's transition function (the key insight — computation is local); and some row contains the accepting state. Each family is a polynomial-size CNF.`,
      },
      {
        title: 'Correctness',
        body: t`A satisfying assignment describes an accepting computation of $V$ on $x$ with some certificate $c$, and vice versa. So $x\in L\iff\varphi_x$ is satisfiable, and $\varphi_x$ is built in polynomial time. Hence SAT is NP-complete: if SAT $\in\mathsf P$, every NP problem is in P.`,
      },
    ],
    remark: t`Resolving $\mathsf P\neq\mathsf{NP}$ would require lower-bound techniques that are non-relativising, non-natural and non-algebrising. Algebraic separations such as VP ≠ VNP are considered a step toward understanding hardness, not a resolution of the Boolean question.`,
  },
  inAI: {
    summary: t`The gap between finding and checking is the organising principle of today's reasoning models. Reinforcement learning from verifiable rewards trains LLMs on maths and code precisely because answers can be checked cheaply (unit tests, exact answers, proof checkers) even when they are hard to produce. Best-of-$n$ sampling with a verifier, tree search over reasoning steps, and AI-generated proofs formalised in Lean all exploit the same asymmetry — and theoretical work on chain-of-thought shows that letting a transformer “think” for polynomially many steps provably increases the class of problems it can solve.`,
    pipeline: [
      { stage: 'Pose', detail: t`A problem with a cheap checker: a test suite, a numeric answer, or a formal statement in Lean.` },
      { stage: 'Search', detail: t`The model generates many candidate solutions or proof steps (sampling, beam or tree search).` },
      { stage: 'Verify', detail: t`Run the checker — polynomial time, like an NP verifier.` },
      { stage: 'Reward', detail: t`Successful candidates become positive training signal (RLVR), sharpening the model's search.` },
      { stage: 'Certify', detail: t`For mathematics, the final artefact is a machine-checked proof: trust rests on the checker, not the model.` },
    ],
    code: {
      language: 'python',
      caption: 'Generate-and-verify: the NP pattern behind verifiable-reward training',
      source: t`
def solve_with_verifier(problem, model, verify, budget=64):
    """Search is expensive and uncertain; verification is cheap and exact."""
    for attempt in range(budget):
        candidate = model.sample(problem, temperature=0.8)
        if verify(problem, candidate):        # e.g. run unit tests, or build a Lean proof
            return candidate, attempt + 1
    return None, budget

def satisfies(clauses, assignment):           # the SAT verifier: linear time
    return all(any(assignment[abs(l)] == (l > 0) for l in c) for c in clauses)
`,
    },
  },
  viz: 'p-vs-np',
  vizCaption: t`A random 3-SAT formula. Toggle variables and the clause strip verifies your assignment instantly; brute-force search may need to try up to $2^n$ assignments. The right panel contrasts the two costs as $n$ grows.`,
  videos: [
    { id: 'YX40hbAHx3s', title: 'P vs. NP and the Computational Complexity Zoo', channel: 'hackerdashery' },
  ],
  references: [
    { label: 'Cook, S. A. (1971). The Complexity of Theorem-Proving Procedures. STOC ’71.', url: 'https://doi.org/10.1145/800157.805047', kind: 'paper' },
    { label: 'Karp, R. M. (1972). Reducibility Among Combinatorial Problems.', url: 'https://doi.org/10.1007/978-1-4684-2001-2_9', kind: 'paper' },
    { label: 'Aaronson, S. (2016). P =? NP. Open Problems in Mathematics, Springer (survey).', url: 'https://www.scottaaronson.com/papers/pnp.pdf', kind: 'notes' },
    { label: 'Merrill & Sabharwal (2023). The Expressive Power of Transformers with Chain of Thought.', url: 'https://arxiv.org/abs/2310.07923', kind: 'paper' },
    { label: 'Clay Mathematics Institute — Millennium Prize Problems.', url: 'https://www.claymath.org/millennium-problems/', kind: 'article' },
    { label: 'P versus NP problem — Wikipedia.', url: 'https://en.wikipedia.org/wiki/P_versus_NP_problem', kind: 'encyclopedia' },
  ],
  related: ['zermelo-theorem', 'shannon-source-coding', 'hoeffding-inequality'],
};

export default entry;
