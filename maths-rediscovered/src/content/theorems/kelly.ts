import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'kelly-criterion',
  catalog: 'MR-018',
  title: 'The Kelly Criterion',
  aka: ['growth-optimal portfolio', 'log-optimal betting', 'Kelly–Breiman theorem'],
  status: 'proven',
  year: 1956,
  yearLabel: '1956 / 1961',
  authors: ['John L. Kelly Jr.', 'Claude Shannon', 'Leo Breiman', 'Edward O. Thorp'],
  domains: ['finance', 'information-theory', 'probability'],
  oneLiner: t`To grow capital fastest over many repeated bets, stake the fraction that maximises expected log-wealth: $f^\star = p - q/b$ for a simple bet. Bet more and you grow slower — and past twice that, your wealth shrinks even though every bet has an edge.`,
  statement: t`g(f) = p\ln(1+bf) + q\ln(1-f),\qquad f^\star = \arg\max_f g(f) = p - \frac{q}{b},\qquad \frac1n\ln\frac{W_n}{W_0}\xrightarrow{\text{a.s.}} g(f)`,
  statementNote: t`$p$ = win probability, $q=1-p$, $b$ = net odds. Breiman (1961): the Kelly strategy maximises the asymptotic growth rate and minimises the expected time to reach any large wealth target. For a continuous asset with drift $\mu$, volatility $\sigma$ and risk-free rate $r$, $f^\star = (\mu-r)/\sigma^2$.`,
  intuition: t`Wealth compounds multiplicatively, so what matters over many bets is the average of the *logarithm* of each gross return, not the average return itself. Maximising the expected return says “bet everything on any edge” — and guarantees eventual ruin. Maximising the expected log balances the two: bet in proportion to your edge, divided by the odds.

The growth curve $g(f)$ is a hill. Betting half of Kelly keeps about three-quarters of the maximum growth with far smaller drawdowns, which is why professionals use fractional Kelly. At roughly twice Kelly the growth rate falls to zero, and beyond that a positive-edge bettor goes broke with certainty.`,
  history: {
    summary: t`John Larry Kelly Jr., a physicist at Bell Labs, published “A New Interpretation of Information Rate” in the *Bell System Technical Journal* in 1956. His motivating example was a gambler with a noisy private wire carrying tips about horse races; he showed the maximum exponential growth rate of the gambler's capital equals Shannon's information rate of the channel. Henry Latané (1959) proposed the geometric-mean criterion in finance independently, and Leo Breiman (1961) proved its asymptotic optimality. Edward Thorp used it to size bets in blackjack (*Beat the Dealer*, 1962) and later at the Princeton-Newport hedge fund; Claude Shannon and Thorp also applied it at the roulette table. The criterion is debated in economics — Paul Samuelson objected that log utility is not everyone's preference — but it remains the reference point for position sizing.`,
    timeline: [
      { year: '1956', event: 'Kelly links optimal betting growth to Shannon’s information rate.' },
      { year: '1959', event: 'Latané’s geometric-mean investment criterion.' },
      { year: '1961', event: 'Breiman proves the asymptotic optimality of log-optimal strategies.' },
      { year: '1962', event: 'Thorp’s *Beat the Dealer* applies Kelly sizing to card counting.' },
      { year: '1969–1979', event: 'Samuelson’s critiques of the “fallacy of maximising the geometric mean”.' },
      { year: '1991', event: 'Cover’s universal portfolios achieve log-optimal growth without knowing the distribution.' },
    ],
  },
  uses: [
    { area: 'Position sizing', detail: t`Quant funds and discretionary traders scale positions by estimated edge over variance, typically at a fraction of full Kelly.` },
    { area: 'Sports betting & market making', detail: t`Bet sizing from model probabilities versus quoted odds.` },
    { area: 'Portfolio theory', detail: t`The growth-optimal portfolio lies on the efficient frontier; universal portfolios approach its growth online.` },
    { area: 'Information theory', detail: t`In a horse race, the doubling rate of the best bettor equals $\log m - H(p)$ at fair odds — entropy priced in money.` },
  ],
  proof: {
    approach: t`The law of large numbers turns long-run growth into an expectation of logs; calculus finds the maximiser.`,
    steps: [
      {
        title: 'Wealth as a product',
        body: t`Betting fraction $f$ each round, $W_n = W_0\prod_{i=1}^n(1+bf)^{X_i}(1-f)^{1-X_i}$ with $X_i\sim$ Bernoulli($p$) i.i.d. Taking logs: $\frac1n\ln\frac{W_n}{W_0} = \frac1n\sum_i\big[X_i\ln(1+bf)+(1-X_i)\ln(1-f)\big]$.`,
      },
      {
        title: 'Strong law of large numbers',
        body: t`The summands are i.i.d. with mean $g(f) = p\ln(1+bf)+q\ln(1-f)$, so $\frac1n\ln(W_n/W_0)\to g(f)$ almost surely, i.e. $W_n\approx W_0e^{ng(f)}$. The fraction with the largest $g$ eventually beats any other fraction by an exponentially growing factor.`,
      },
      {
        title: 'Maximise',
        body: t`$g$ is strictly concave on $[0,1)$ ($g''<0$). Setting $g'(f) = \frac{pb}{1+bf}-\frac{q}{1-f} = 0$ gives $pb(1-f) = q(1+bf)$, so $f^\star = \frac{pb-q}{b} = p-\frac qb$ (clipped at 0 if the edge $pb-q$ is negative).`,
      },
      {
        title: 'Over-betting',
        body: t`Expanding for a small edge, $g(f)\approx f\,(pb-q) - \tfrac12 f^2\,(pb^2+q) $, a parabola with peak at $f^\star$ and zero at $\approx2f^\star$. Beyond that $g<0$ and $W_n\to0$ almost surely, despite a positive expected return per bet.`,
      },
      {
        title: 'Information-theoretic form',
        body: t`For a horse race with $m$ horses at odds $o_i$ and wealth split $w_i$, $\mathbb E\ln(\text{gain}) = \sum_ip_i\ln(w_io_i)$, which by Gibbs' inequality is maximised by $w=p$ (bet in proportion to the probabilities). At fair odds $o_i = m$, the optimal doubling rate is $\log m - H(p)$.`,
      },
    ],
  },
  inAI: {
    summary: t`A machine-learning trading system outputs probabilities (or expected returns with uncertainty); Kelly sizing turns them into positions. The result is only as good as the model's **calibration**: an over-confident model systematically overbets, which the growth curve shows is far more damaging than underbetting. There is also a direct equivalence: maximising expected log-wealth in a horse race is the same as minimising cross-entropy between your betting distribution and reality — the log-loss used to train classifiers and LLMs is literally the Kelly bettor's objective.`,
    pipeline: [
      { stage: 'Forecast', detail: t`A model (gradient boosting, transformer on order-book or news features) predicts $p$ for an outcome or the return distribution of an asset.` },
      { stage: 'Calibrate', detail: t`Fit isotonic or temperature scaling on held-out data so predicted 60% events happen ~60% of the time.` },
      { stage: 'Edge vs price', detail: t`Compare with market odds/price to get edge $pb-q$ (or $\mu - r$ and $\sigma^2$).` },
      { stage: 'Size', detail: t`Compute $f^\star$, multiply by a safety fraction (¼–½) to absorb estimation error, and cap by risk limits.` },
      { stage: 'Monitor', detail: t`Track realised log-growth; a persistent gap below forecast signals miscalibration.` },
    ],
    code: {
      language: 'python',
      caption: 'Fractional Kelly sizing from a calibrated model probability',
      source: t`
def kelly_fraction(p_model, decimal_odds, fraction=0.5, cap=0.1):
    b = decimal_odds - 1.0                 # net odds
    edge = p_model * b - (1 - p_model)
    if edge <= 0:
        return 0.0
    f_star = edge / b                      # = p - q/b
    return min(fraction * f_star, cap)     # half-Kelly, capped by a risk limit

def kelly_continuous(mu, r, sigma):
    return (mu - r) / sigma**2             # Merton fraction for a log-normal asset
`,
    },
  },
  viz: 'kelly',
  vizCaption: t`Left: expected log-growth per bet against the staked fraction, with half, full and double Kelly marked. Right: thirty simulated bettors per strategy facing identical coin flips over 400 bets (log scale).`,
  videos: [
    { id: 'u0E92XePpps', title: 'The Math Behind Optimal Bet Sizing' },
    { id: 'o7YIa1w58Yc', title: 'Paul Wilmott on Quantitative Finance, Chapter 17: Kelly criterion' },
  ],
  references: [
    { label: 'Kelly, J. L. (1956). A New Interpretation of Information Rate. Bell System Technical Journal 35(4).', url: 'https://doi.org/10.1002/j.1538-7305.1956.tb03809.x', kind: 'paper' },
    { label: 'Breiman, L. (1961). Optimal Gambling Systems for Favorable Games. Proc. Fourth Berkeley Symp. Math. Stat. Prob.', url: 'https://projecteuclid.org/euclid.bsmsp/1200512159', kind: 'paper' },
    { label: 'Thorp, E. O. (2006). The Kelly Criterion in Blackjack, Sports Betting, and the Stock Market. Handbook of Asset and Liability Management.', url: 'https://doi.org/10.1016/S1872-0978(06)01009-X', kind: 'paper' },
    { label: 'Cover & Thomas, Elements of Information Theory, ch. 6: Gambling and Data Compression.', url: 'https://doi.org/10.1002/047174882X', kind: 'book' },
    { label: 'Kelly criterion — Wikipedia.', url: 'https://en.wikipedia.org/wiki/Kelly_criterion', kind: 'encyclopedia' },
  ],
  related: ['shannon-source-coding', 'black-scholes-ito', 'kl-divergence-gibbs-inequality'],
};

export default entry;
