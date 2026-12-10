import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'black-scholes-ito',
  catalog: 'MR-019',
  title: "Itô's Lemma & the Black–Scholes Formula",
  aka: ['Black–Scholes–Merton model', 'stochastic chain rule', 'risk-neutral pricing'],
  status: 'proven',
  year: 1973,
  yearLabel: '1944 / 1951 / 1973',
  authors: ['Kiyosi Itô', 'Fischer Black', 'Myron Scholes', 'Robert C. Merton'],
  domains: ['finance', 'probability'],
  oneLiner: t`Itô's chain rule for random processes, applied to a continuously hedged option, removes all risk — so the option's price must solve a deterministic equation, giving a closed-form price that depends on volatility but not on the stock's expected return.`,
  statement: t`\begin{gathered}dS_t = \mu S_t\,dt + \sigma S_t\,dW_t \quad\Longrightarrow \\ C(S,t) = S\,N(d_1) - Ke^{-r(T-t)}N(d_2),\quad d_{1,2} = \frac{\ln(S/K) + (r\pm\tfrac12\sigma^2)(T-t)}{\sigma\sqrt{T-t}}\end{gathered}`,
  statementNote: t`Itô's lemma: for smooth $f(t,S)$, $df = \big(f_t + \mu Sf_S + \tfrac12\sigma^2S^2f_{SS}\big)dt + \sigma Sf_S\,dW$. The call price $C$ solves the Black–Scholes PDE $C_t + \tfrac12\sigma^2S^2C_{SS} + rSC_S - rC = 0$ with $C(S,T) = (S-K)^+$.`,
  intuition: t`Ordinary calculus says $df = f'\,dx$. For a jittery random path, increments $dW$ are of size $\sqrt{dt}$, so their squares — of size $dt$ — do not vanish, and the second derivative contributes a systematic drift: that is Itô's correction $\tfrac12\sigma^2S^2f_{SS}\,dt$.

Black, Scholes and Merton noticed that an option and its underlying stock are driven by the same random shock $dW$. Hold the option and short exactly $\Delta = \partial C/\partial S$ shares, and the shocks cancel: the combined position is momentarily riskless, so it must earn the risk-free rate. That single no-arbitrage condition pins down the price — and the stock's expected return $\mu$ drops out entirely.`,
  history: {
    summary: t`Louis Bachelier modelled Paris bond prices with Brownian motion in his 1900 thesis, five years before Einstein's work on Brownian motion. Kiyosi Itô built stochastic integration (1944) and the stochastic chain rule (1951) while working at Japan's Cabinet Statistics Bureau during and after the war. Fischer Black and Myron Scholes derived their option formula in 1969–70; the *Journal of Political Economy* initially rejected the paper, which appeared in 1973, the year the Chicago Board Options Exchange opened. Robert Merton supplied the continuous-time hedging argument and generalisations. Texas Instruments soon sold calculators with the formula built in. Scholes and Merton received the 1997 Nobel Memorial Prize (Black had died in 1995); a year later, Long-Term Capital Management, where both were partners, collapsed — a reminder that the model's assumptions (constant volatility, continuous trading, normal returns) fail in crises.`,
    timeline: [
      { year: '1900', event: 'Bachelier’s *Théorie de la spéculation* models prices with Brownian motion.' },
      { year: '1944', event: 'Itô defines the stochastic integral.' },
      { year: '1951', event: 'Itô’s lemma — the chain rule for stochastic processes.' },
      { year: '1973', event: 'Black & Scholes and Merton publish; CBOE opens.' },
      { year: '1987', event: 'The October crash produces the persistent implied-volatility “smile”.' },
      { year: '1997', event: 'Nobel Memorial Prize to Scholes and Merton.' },
      { year: '2018', event: 'Deep hedging: neural networks learn hedges under frictions where the formula breaks.' },
      { year: '2020', event: 'Score-based diffusion models generate images by solving Itô SDEs in reverse.' },
    ],
  },
  uses: [
    { area: 'Options markets', detail: t`Quotes are given in implied volatility — the $\sigma$ that makes the formula match the market price.` },
    { area: 'Hedging & risk', detail: t`Delta, gamma and vega from the formula drive dealers' hedging and banks' risk reports.` },
    { area: 'Corporate finance', detail: t`Employee stock options, convertible bonds and real options (the right to expand or abandon a project) are valued with the same tools.` },
    { area: 'Generative AI', detail: t`Diffusion models describe the noising process as an Itô SDE; sampling integrates the reverse-time SDE.` },
  ],
  proof: {
    approach: t`Derive Itô's lemma by a second-order Taylor expansion, build the delta-hedged portfolio, and solve the resulting PDE by risk-neutral expectation (Feynman–Kac).`,
    steps: [
      {
        title: "Itô's lemma",
        body: t`Taylor-expand $f(t+dt, S+dS) - f = f_t\,dt + f_S\,dS + \tfrac12 f_{SS}\,(dS)^2 + \dots$. With $dS = \mu S\,dt + \sigma S\,dW$ and the multiplication rules $(dW)^2 = dt$, $dt\,dW = (dt)^2 = 0$ (quadratic variation of Brownian motion), $(dS)^2 = \sigma^2S^2\,dt$. Substituting gives $df = (f_t + \mu Sf_S + \tfrac12\sigma^2S^2f_{SS})dt + \sigma Sf_S\,dW$.`,
      },
      {
        title: 'Delta hedge',
        body: t`Form $\Pi = C - \Delta S$. Then $d\Pi = (C_t + \mu SC_S + \tfrac12\sigma^2S^2C_{SS} - \Delta\mu S)dt + \sigma S(C_S - \Delta)dW$. Choosing $\Delta = C_S$ eliminates the $dW$ term — and with it every appearance of $\mu$.`,
      },
      {
        title: 'No arbitrage ⇒ PDE',
        body: t`A riskless portfolio must earn the risk-free rate: $d\Pi = r\Pi\,dt = r(C - SC_S)dt$. Equating with step 2 gives $C_t + \tfrac12\sigma^2S^2C_{SS} + rSC_S - rC = 0$.`,
      },
      {
        title: 'Feynman–Kac',
        body: t`The PDE's solution with terminal payoff $(S-K)^+$ is $C = e^{-r(T-t)}\,\mathbb E^{\mathbb Q}[(S_T-K)^+]$ where under $\mathbb Q$, $dS = rS\,dt + \sigma S\,dW$. By Itô applied to $\ln S$, $S_T = S\exp\big((r-\tfrac12\sigma^2)\tau + \sigma\sqrt\tau Z\big)$, $Z\sim\mathcal N(0,1)$, $\tau = T-t$.`,
      },
      {
        title: 'Evaluate the expectation',
        body: t`$S_T>K$ iff $Z > -d_2$. Then $\mathbb E[(S_T-K)\mathbf 1_{S_T>K}] = Se^{r\tau}N(d_1) - KN(d_2)$, where the first term follows by completing the square in the Gaussian integral (shifting $Z$ by $\sigma\sqrt\tau$). Discounting by $e^{-r\tau}$ yields the formula.`,
      },
    ],
    remark: t`Real markets violate the assumptions: volatility is stochastic, returns have fat tails, trading has costs. Practitioners keep the formula as a quoting convention and model the deviations (local/stochastic volatility, jumps), increasingly with machine learning.`,
  },
  inAI: {
    summary: t`Itô calculus is the mathematical engine of diffusion models, the technology behind most image, video and audio generators. Training corrupts data along a forward SDE $dx = f(x,t)dt + g(t)dW$; a network learns the score $\nabla_x\log p_t(x)$; sampling runs Anderson's reverse-time SDE $dx = [f - g^2\nabla_x\log p_t(x)]dt + g\,d\bar W$, whose derivation uses Itô's lemma and the Fokker–Planck equation. In finance, the same toolkit meets machine learning in deep hedging and neural surrogates that price exotic derivatives orders of magnitude faster than Monte Carlo.`,
    pipeline: [
      { stage: 'Forward SDE', detail: t`Add Gaussian noise to data over time $t\in[0,1]$ (e.g. variance-preserving SDE).` },
      { stage: 'Score matching', detail: t`Train a network to predict the added noise, equivalent to estimating $\nabla_x\log p_t(x)$.` },
      { stage: 'Reverse SDE / ODE', detail: t`Integrate from pure noise back to data with the learned score (Euler–Maruyama or a probability-flow ODE solver).` },
      { stage: 'Guidance', detail: t`Add prompt-conditioned score terms (classifier-free guidance) to steer samples.` },
      { stage: 'Finance analogue', detail: t`Simulate $dS$ paths, let a network choose hedges, train it to minimise hedging P&L risk under costs (deep hedging).` },
    ],
    code: {
      language: 'python',
      caption: 'Black–Scholes price, delta, and a Monte Carlo check',
      source: t`
import numpy as np
from scipy.stats import norm

def bs_call(S, K, r, sigma, T):
    d1 = (np.log(S / K) + (r + 0.5 * sigma**2) * T) / (sigma * np.sqrt(T))
    d2 = d1 - sigma * np.sqrt(T)
    return S * norm.cdf(d1) - K * np.exp(-r * T) * norm.cdf(d2), norm.cdf(d1)

def mc_call(S, K, r, sigma, T, n=1_000_000, seed=0):
    Z = np.random.default_rng(seed).standard_normal(n)
    ST = S * np.exp((r - 0.5 * sigma**2) * T + sigma * np.sqrt(T) * Z)   # Itô ⇒ log-normal
    return np.exp(-r * T) * np.maximum(ST - K, 0).mean()

print(bs_call(100, 105, 0.04, 0.25, 1.0))   # price ≈ 9.56, delta ≈ 0.54
print(mc_call(100, 105, 0.04, 0.25, 1.0))   # agrees to ~2 decimal places
`,
    },
  },
  viz: 'black-scholes',
  vizCaption: t`Left: risk-neutral geometric-Brownian-motion paths (green finish in the money). Right: a Monte Carlo estimate of the discounted payoff converging to the closed-form Black–Scholes price as paths accumulate.`,
  videos: [
    { id: 'A5w-dEgIU1M', title: 'The Trillion Dollar Equation', channel: 'Veritasium' },
    { id: 'lnGneNswD-M', title: 'The Math of “The Trillion Dollar Equation” (delta-hedging derivation)' },
  ],
  references: [
    { label: 'Black, F. & Scholes, M. (1973). The Pricing of Options and Corporate Liabilities. J. Political Economy 81(3).', url: 'https://doi.org/10.1086/260062', kind: 'paper' },
    { label: 'Merton, R. C. (1973). Theory of Rational Option Pricing. Bell J. Econ. Manage. Sci. 4(1).', url: 'https://doi.org/10.2307/3003143', kind: 'paper' },
    { label: 'Song et al. (2020). Score-Based Generative Modeling through Stochastic Differential Equations.', url: 'https://arxiv.org/abs/2011.13456', kind: 'paper' },
    { label: 'Buehler, Gonon, Teichmann & Wood (2018). Deep Hedging.', url: 'https://arxiv.org/abs/1802.03042', kind: 'paper' },
    { label: 'Itô\'s lemma — Wikipedia.', url: 'https://en.wikipedia.org/wiki/It%C3%B4%27s_lemma', kind: 'encyclopedia' },
  ],
  related: ['kelly-criterion', 'central-limit-theorem', 'bayes-theorem'],
};

export default entry;
